/**
 * XLS Upload Controller — Multi-Sheet Support
 *
 * Accepts a `sheetConfig` JSON array from the frontend:
 *   [{ name: "Index", role: "ratebook" }, { name: "PH", role: "reference" }, ...]
 *
 * Roles:
 *   "ratebook"  → parse as material/rate rows, save to Material + MaterialRate collections
 *   "reference" → parse as work-analysis rows, return as preview only (not stored)
 *   "skip"      → ignore completely
 *
 * Falls back to legacy behaviour (auto-detect Index + PH) if no sheetConfig is sent.
 */

const xlsx    = require('xlsx')
const path    = require('path')
const fs      = require('fs')
const { execSync } = require('child_process')
const Material     = require('../models/Material')
const MaterialRate = require('../models/MaterialRate')
const Department   = require('../models/Department')
const logger       = require('../utils/logger')

// ─── Category detection ───────────────────────────────────────────────────────
const CATEGORY_KEYWORDS = [
  ['LABOUR RATES', 'Labour'], ['LABOR RATES', 'Labour'], ['SKILLED WORKMEN', 'Labour'],
  ['PUBLIC HEALTH', 'Plumbing'], ['SLUICE VALVE', 'Plumbing'], ['BUTTERFLY VALVE', 'Plumbing'],
  ['DUCTILE IRON', 'Plumbing'], ['HDPE PIPE', 'Plumbing'], ['G.I. PIPE', 'Plumbing'],
  ['AC PIPE', 'Plumbing'], ['RCC PIPE', 'Plumbing'], ['SEWER', 'Plumbing'],
  ['PVC PIPE', 'Plumbing'], ['CI PIPE', 'Plumbing'], ['GRP PIPE', 'Plumbing'],
  ['PRE-STRESSED', 'Plumbing'], ['COLLAR', 'Plumbing'],
  ['RUBBER RING', 'Plumbing'], ['SOCKET AND SPIGOT', 'Plumbing'],
  ['ELECTRICAL', 'Electrical'], ['WIRING', 'Electrical'],
  ['GRANITE', 'Finishing'], ['MARBLE', 'Finishing'], ['CUDDAPAH', 'Finishing'],
  ['SHAHABAD', 'Finishing'], ['CERAMIC TILE', 'Finishing'], ['FALSE CEILING', 'Finishing'],
  ['GYPBOARD', 'Finishing'], ['LAMINATED SHEET', 'Finishing'], ['PARTICLE BOARD', 'Finishing'],
  ['FLUSH DOOR', 'Finishing'], ['PAINT', 'Finishing'], ['GLASS', 'Finishing'],
  ['GLAZING', 'Finishing'], ['PARTITION', 'Finishing'], ['EPOXY', 'Finishing'],
  ['WALL PANELING', 'Finishing'], ['PVC DOOR', 'Finishing'], ['ALUMINIUM', 'Finishing'],
  ['MILD STEEL', 'Structural'], ['STRUCTURAL STEEL', 'Structural'],
  ['SCAFFOLDING', 'Structural'], ['SCAFFOLD', 'Structural'], ['LIFT CHARGE', 'Structural'],
  ['STONE', 'Civil'], ['ROAD WORK', 'Civil'], ['ROAD MATERIAL', 'Civil'],
  ['EARTH WORK', 'Civil'], ['QUARRYING', 'Civil'], ['BLASTING', 'Civil'],
  ['DISMANTLING', 'Civil'], ['CLEARING SITE', 'Civil'], ['LIME', 'Civil'],
  ['CEMENT', 'Civil'], ['MORTAR', 'Civil'], ['CONCRETE', 'Civil'],
  ['MASONRY', 'Civil'], ['BRICK', 'Civil'], ['AEROCON', 'Civil'],
  ['FLYASH', 'Civil'], ['TIMBER', 'Civil'], ['ROOFING', 'Civil'],
  ['BAILING OUT WATER', 'Civil'], ['BUILDING ITEM', 'Civil'], ['RATES OF MATERIAL', 'Civil'],
  ['ROAD', 'Civil'], ['METAL', 'Structural'],
]

const detectCategory = (desc = '', current) => {
  const u = desc.toUpperCase()
  for (const [kw, cat] of CATEGORY_KEYWORDS) if (u.includes(kw)) return cat
  return current
}

// ─── Unit normalizer ──────────────────────────────────────────────────────────
const normalizeUnit = (raw = '') => {
  const r = raw.toLowerCase().trim()
  if (r.includes('day') || r === 'd') return 'day'
  if (r.includes('1000 nos') || r.includes('1000 no')) return 'piece'
  if (r.includes('cum') || r.includes('cmt') || r.includes('m3')) return 'm3'
  if (r.startsWith('kg') || r.includes('kgs')) return 'kg'
  if (r.includes('quintal')) return 'quintal'
  if (r.includes('tonne') || (r.startsWith('mt') && !r.includes('mtr'))) return 'ton'
  if (r.includes('rmt') || r.includes('metre') || r.includes('meter')) return 'rmt'
  if (r.includes('sqm') || r.includes('sq.m')) return 'sqm'
  if (r.includes('bag')) return 'bag'
  if (r.includes('ltr') || r.includes('litre') || r.includes('liter')) return 'liter'
  if (r.includes('nos') || r.includes('no.') || r.includes('each')) return 'piece'
  return 'piece'
}

const SKIP_EXACT  = new Set(['3','4','5','1','2','Description','Details','Unit','S.S. Item No.'])
const SKIP_STARTS = ['NOTE','Note','note','S. No','Sl. No','S.S. Item','Details','Description','COMMON MATERIAL']
const shouldSkip  = (d) => {
  if (!d || d.length < 2 || d.length > 200) return true
  if (SKIP_EXACT.has(d)) return true
  return SKIP_STARTS.some(p => d.startsWith(p))
}

// ─── Parse rate-book sheet (Index-style) ─────────────────────────────────────
const parseRateSheet = (sheet) => {
  const rows = xlsx.utils.sheet_to_json(sheet, { header: 1, defval: '' })
  const items = []
  let currentCategory = 'Civil'
  let parentDesc = ''

  for (const row of rows) {
    const col1 = String(row[1] ?? '').trim()
    const col2 = String(row[2] ?? '').trim()
    const col3 = String(row[3] ?? '').trim()
    const col4 = String(row[4] ?? '').trim()
    const col5 = String(row[5] ?? '').trim()
    const rate  = parseFloat(col5)

    if (isNaN(rate) || rate <= 0) {
      if (col3 && col3.length > 3) {
        currentCategory = detectCategory(col3, currentCategory)
        if (!col3.startsWith('(') && !col3.startsWith('Note') && !col3.startsWith('NOTE'))
          parentDesc = col3
      }
      continue
    }

    if (shouldSkip(col3)) continue

    let name = col3
    const isDim = parentDesc && col3.length < 50 && (
      col3.toLowerCase().includes('mm') || col3.toLowerCase().includes('dia') ||
      ['white','blue','red','black','grey','green','brown'].includes(col3.toLowerCase().trim()) ||
      /^\d/.test(col3)
    )
    if (isDim) name = `${parentDesc} - ${col3}`

    const ssCode = (col2 && !SKIP_EXACT.has(col2)) ? col2 : col1
    items.push({ ssCode: ssCode.slice(0, 20), name: name.slice(0, 200).trim(), unit: normalizeUnit(col4), category: currentCategory, rate })
  }
  return items
}

// ─── Parse work-analysis sheet (PH-style) ────────────────────────────────────
const parseWorkSheet = (sheet) => {
  const rows = xlsx.utils.sheet_to_json(sheet, { header: 1, defval: '' })
  const items = []
  let parentCode = '', parentDesc = ''

  for (const row of rows) {
    const indexCode = String(row[0] ?? '').trim()
    const desc      = String(row[2] ?? '').trim()
    const unitRaw   = String(row[3] ?? '').trim()
    const qty    = parseFloat(String(row[4] ?? ''))
    const rate   = parseFloat(String(row[5] ?? ''))
    const amount = parseFloat(String(row[6] ?? ''))

    if (indexCode && indexCode !== 'Index-code') { parentCode = indexCode; parentDesc = desc }
    if (!desc || desc.length < 3 || ['1','2','3','4','5','6','7'].includes(desc)) continue
    if (isNaN(qty) && isNaN(rate) && isNaN(amount)) continue

    items.push({
      workItemCode: parentCode, workItemDesc: parentDesc.slice(0, 150),
      componentDescription: desc.slice(0, 150), unit: normalizeUnit(unitRaw),
      quantity: isNaN(qty) ? null : qty, rate: isNaN(rate) ? null : rate,
      amount:   isNaN(amount) ? null : amount,
    })
  }
  return items
}

// ─── Auto-detect sheet role from its name ────────────────────────────────────
const autoDetectRole = (name) => {
  const n = name.toLowerCase()
  if (n.includes('index') || n.includes('rate') || n.includes('material') || n.includes('labour')) return 'ratebook'
  if (n.includes('ph') || n.includes('work') || n.includes('analysis') || n.includes('item'))     return 'reference'
  return 'ratebook' // default: treat as rate book
}

// ─── LibreOffice .xls → .xlsx conversion ─────────────────────────────────────
const ensureXlsx = (filePath) => {
  if (filePath.toLowerCase().endsWith('.xlsx')) return filePath
  const outDir = path.dirname(filePath)
  try {
    execSync(`libreoffice --headless --convert-to xlsx "${filePath}" --outdir "${outDir}"`, { timeout: 30000 })
    return path.join(outDir, `${path.basename(filePath, path.extname(filePath))}.xlsx`)
  } catch (e) {
    throw new Error(`LibreOffice conversion failed: ${e.message}`)
  }
}

// ─── Save rate-book sheet to DB ───────────────────────────────────────────────
const saveRateSheet = async (sheetName, items, targetYear, deptId, userId) => {
  const result = { sheetName, role: 'ratebook', materialsCreated: 0, ratesCreated: 0, skipped: 0, errors: [] }

  for (const item of items) {
    try {
      // Upsert material
      let material = await Material.findOne({
        name: { $regex: new RegExp(`^${item.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
      })
      if (!material) {
        material = await Material.create({
          name: item.name, unit: item.unit, category: item.category,
          description: `SS Code: ${item.ssCode || '—'}`,
        })
        result.materialsCreated++
      }

      // Upsert rate
      const exists = await MaterialRate.findOne({ materialId: material._id, year: targetYear, departmentId: deptId })
      if (!exists) {
        await MaterialRate.create({ materialId: material._id, year: targetYear, rate: item.rate, departmentId: deptId, uploadedBy: userId })
        result.ratesCreated++
      } else {
        result.skipped++
      }
    } catch (err) {
      result.errors.push(`${item.name.slice(0, 50)}: ${err.message}`)
    }
  }

  return result
}

// ─── Main handler ─────────────────────────────────────────────────────────────
// @route POST /api/upload/xls
exports.uploadXLS = async (req, res, next) => {
  let xlsxPath = null

  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' })

    const targetYear = parseInt(req.body.year ?? 2005)

    // Resolve department
    let deptId = req.body.departmentId
    if (req.user.role === 'departmentadmin') deptId = req.user.departmentId?._id
    if (!deptId) return res.status(400).json({ success: false, message: 'Department is required' })

    const dept = await Department.findById(deptId)
    if (!dept) return res.status(404).json({ success: false, message: 'Department not found' })

    // Parse sheetConfig from frontend (array of { name, role })
    let sheetConfig = []
    if (req.body.sheetConfig) {
      try { sheetConfig = JSON.parse(req.body.sheetConfig) } catch { sheetConfig = [] }
    }

    // Convert if .xls
    xlsxPath = ensureXlsx(req.file.path)
    const wb = xlsx.readFile(xlsxPath)
    logger.info(`XLS upload: sheets=[${wb.SheetNames.join(', ')}], year=${targetYear}, dept=${dept.name}`)

    // If no sheetConfig from frontend, fall back to auto-detect
    if (sheetConfig.length === 0) {
      sheetConfig = wb.SheetNames.map(name => ({ name, role: autoDetectRole(name) }))
    }

    const sheetResults  = []
    const allPhItems    = []
    let   phItemsTotal  = 0

    for (const { name, role } of sheetConfig) {
      const wsObj = wb.Sheets[name]
      if (!wsObj) continue // sheet was renamed or missing

      if (role === 'ratebook') {
        const items  = parseRateSheet(wsObj)
        logger.info(`  Sheet "${name}" (ratebook): ${items.length} items`)
        const result = await saveRateSheet(name, items, targetYear, deptId, req.user._id)
        sheetResults.push(result)

      } else if (role === 'reference') {
        const items = parseWorkSheet(wsObj)
        logger.info(`  Sheet "${name}" (reference): ${items.length} items`)
        phItemsTotal += items.length
        allPhItems.push(...items.slice(0, 500)) // cap preview
        sheetResults.push({ sheetName: name, role: 'reference', itemsReturned: items.length })

      } else {
        // skip
        logger.info(`  Sheet "${name}" skipped`)
        sheetResults.push({ sheetName: name, role: 'skip' })
      }
    }

    // Cleanup temp files
    try {
      if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path)
      if (xlsxPath !== req.file.path && fs.existsSync(xlsxPath)) fs.unlinkSync(xlsxPath)
    } catch (_) {}

    // Build summary message
    const totalCreated  = sheetResults.filter(s => s.role === 'ratebook').reduce((s, r) => s + (r.materialsCreated ?? 0), 0)
    const totalRates    = sheetResults.filter(s => s.role === 'ratebook').reduce((s, r) => s + (r.ratesCreated ?? 0), 0)
    const totalSkipped  = sheetResults.filter(s => s.role === 'ratebook').reduce((s, r) => s + (r.skipped ?? 0), 0)

    res.json({
      success: true,
      message: `Import complete: ${totalCreated} materials created, ${totalRates} rates added, ${totalSkipped} skipped`,
      sheetResults,
      phItems: allPhItems.slice(0, 500),
      phItemsTotal,
      // Legacy fields for backward compat
      results: {
        indexSheet: { materialsCreated: totalCreated, ratesCreated: totalRates, skipped: totalSkipped, errors: [] }
      },
    })

  } catch (err) {
    try {
      if (req.file?.path && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path)
      if (xlsxPath && xlsxPath !== req.file?.path && fs.existsSync(xlsxPath)) fs.unlinkSync(xlsxPath)
    } catch (_) {}
    next(err)
  }
}
