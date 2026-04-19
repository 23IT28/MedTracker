import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import mongoose from 'mongoose'

const app = express()
const PORT = process.env.PORT || 4000
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/medtrack'

app.use(cors())
app.use(express.json())

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['patient', 'pharmacy'], required: true },
    shopName: { type: String, default: null },
    shopLocation: { type: String, default: null },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    lastLoginAt: { type: Date, default: null }
  },
  { timestamps: true }
)

const medicineSchema = new mongoose.Schema(
  {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true },
    pharmacyName: { type: String, required: true, trim: true },
    location: { type: String, required: true, trim: true },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    price: { type: Number, required: true },
    stock: { type: Number, required: true },
    expiryDate: { type: String, required: true },
    activeIngredient: { type: String, default: '' },
    dosage: { type: String, default: '' },
    isGeneric: { type: Boolean, default: false },
    substitutionGroup: { type: String, default: '' }
  },
  { timestamps: true }
)

const courierSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    phone: { type: String, required: true },
    partnerType: { type: String, enum: ['volunteer', 'delivery_partner'], required: true },
    verified: { type: Boolean, default: true },
    isAvailable: { type: Boolean, default: true },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    currentRelayRequestId: { type: mongoose.Schema.Types.ObjectId, ref: 'RelayRequest', default: null }
  },
  { timestamps: true }
)

const relayRequestSchema = new mongoose.Schema(
  {
    medicineName: { type: String, required: true },
    requiredQuantity: { type: Number, default: 1 },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    patientName: { type: String, default: 'Patient' },
    patientLocation: { type: String, required: true },
    patientLatitude: { type: Number, default: null },
    patientLongitude: { type: Number, default: null },
    status: { type: String, enum: ['courier_assigned', 'picked_up', 'delivered', 'cancelled'], default: 'courier_assigned' },
    matchedMedicineId: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', default: null },
    pharmacyOwnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    pharmacyName: { type: String, default: null },
    pharmacyLocation: { type: String, default: null },
    pharmacyLatitude: { type: Number, default: null },
    pharmacyLongitude: { type: Number, default: null },
    courierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Courier', default: null },
    courierName: { type: String, default: null },
    courierPhone: { type: String, default: null },
    courierLatitude: { type: Number, default: null },
    courierLongitude: { type: Number, default: null },
    estimatedDistanceKm: { type: Number, default: null },
    handoverConfirmedAt: { type: Date, default: null },
    receivedConfirmedAt: { type: Date, default: null },
    timeline: [{ status: String, actor: String, message: String, latitude: Number, longitude: Number, timestamp: { type: Date, default: Date.now } }]
  },
  { timestamps: true }
)

const sosRequestSchema = new mongoose.Schema(
  {
    medicineName: { type: String, required: true },
    location: { type: String, required: true },
    status: { type: String, required: true },
    createdAt: { type: Date, default: Date.now }
  },
  { versionKey: false }
)

const User = mongoose.model('User', userSchema)
const Medicine = mongoose.model('Medicine', medicineSchema)
const Courier = mongoose.model('Courier', courierSchema)
const RelayRequest = mongoose.model('RelayRequest', relayRequestSchema)
const SOSRequest = mongoose.model('SOSRequest', sosRequestSchema)

function parseCoordinate(value) {
  if (value === undefined || value === null || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : NaN
}

function daysUntil(dateString) {
  const now = new Date()
  const target = new Date(dateString)
  if (Number.isNaN(target.getTime())) return 9999
  return Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
}

function kmDistance(aLat, aLng, bLat, bLng) {
  if ([aLat, aLng, bLat, bLng].some((n) => n === null || n === undefined)) return Number.POSITIVE_INFINITY
  const r = 6371
  const toRad = (n) => (n * Math.PI) / 180
  const dLat = toRad(bLat - aLat)
  const dLng = toRad(bLng - aLng)
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2
  return r * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x))
}

function getStockStatus(stock) {
  if (stock <= 0) return 'Out of stock'
  if (stock < 15) return 'Limited stock'
  return 'Available'
}

function sanitizeUser(user) {
  if (!user) return null
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    shopName: user.shopName || null,
    shopLocation: user.shopLocation || null,
    latitude: user.latitude ?? null,
    longitude: user.longitude ?? null,
    lastLoginAt: user.lastLoginAt || null
  }
}

function normalizeMedicine(medicine, coords = null) {
  const distanceKm = coords ? kmDistance(coords.latitude, coords.longitude, medicine.latitude, medicine.longitude) : Number.POSITIVE_INFINITY
  return {
    id: String(medicine._id),
    ownerId: String(medicine.ownerId),
    name: medicine.name,
    pharmacyName: medicine.pharmacyName,
    location: medicine.location,
    latitude: medicine.latitude ?? null,
    longitude: medicine.longitude ?? null,
    price: medicine.price,
    stock: medicine.stock,
    expiryDate: medicine.expiryDate,
    activeIngredient: medicine.activeIngredient || '',
    dosage: medicine.dosage || '',
    isGeneric: Boolean(medicine.isGeneric),
    substitutionGroup: medicine.substitutionGroup || '',
    stockStatus: getStockStatus(medicine.stock),
    expiryWarning: daysUntil(medicine.expiryDate) <= 30,
    distanceKm: Number.isFinite(distanceKm) ? Number(distanceKm.toFixed(2)) : null
  }
}

function normalizeSOSRequest(request) {
  return { id: String(request._id), medicineName: request.medicineName, location: request.location, status: request.status, createdAt: request.createdAt }
}

function slugifyMedicinePart(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

function buildSubstitutionGroup(activeIngredient, dosage, name) {
  const base = slugifyMedicinePart(activeIngredient) || slugifyMedicinePart(name)
  const strength = slugifyMedicinePart(dosage)
  return [base, strength].filter(Boolean).join('_')
}

function normalizeRelayRequest(request) {
  return {
    id: String(request._id),
    medicineName: request.medicineName,
    requiredQuantity: request.requiredQuantity,
    patientId: request.patientId ? String(request.patientId) : null,
    patientName: request.patientName,
    patientLocation: request.patientLocation,
    patientLatitude: request.patientLatitude,
    patientLongitude: request.patientLongitude,
    status: request.status,
    pharmacyOwnerId: request.pharmacyOwnerId ? String(request.pharmacyOwnerId) : null,
    pharmacyName: request.pharmacyName,
    pharmacyLocation: request.pharmacyLocation,
    pharmacyLatitude: request.pharmacyLatitude,
    pharmacyLongitude: request.pharmacyLongitude,
    courierId: request.courierId ? String(request.courierId) : null,
    courierName: request.courierName,
    courierPhone: request.courierPhone,
    courierLatitude: request.courierLatitude,
    courierLongitude: request.courierLongitude,
    estimatedDistanceKm: request.estimatedDistanceKm,
    handoverConfirmedAt: request.handoverConfirmedAt,
    receivedConfirmedAt: request.receivedConfirmedAt,
    timeline: request.timeline || [],
    createdAt: request.createdAt
  }
}

async function getCurrentUser(req) {
  const userId = req.header('x-user-id')
  if (!userId || !mongoose.Types.ObjectId.isValid(userId)) return null
  return User.findById(userId)
}

async function requirePharmacyOwner(req, res) {
  const user = await getCurrentUser(req)
  if (!user) return res.status(401).json({ message: 'Please login first.' })
  if (user.role !== 'pharmacy') return res.status(403).json({ message: 'Only pharmacy owners can perform this action.' })
  return user
}

async function seedDatabase() {
  const [userCount, medicineCount, courierCount] = await Promise.all([
    User.countDocuments(),
    Medicine.countDocuments(),
    Courier.countDocuments()
  ])

  let users = await User.find()
  if (!userCount) {
    users = await User.insertMany([
      { name: 'Demo Patient', email: 'patient@medtrack.app', password: 'demo123', role: 'patient' },
      { name: 'CityCare Owner', email: 'pharmacy@medtrack.app', password: 'demo123', role: 'pharmacy', shopName: 'CityCare Pharmacy', shopLocation: 'Coimbatore', latitude: 11.0168, longitude: 76.9558 },
      { name: 'MediHub Owner', email: 'medihub@medtrack.app', password: 'demo123', role: 'pharmacy', shopName: 'MediHub', shopLocation: 'Coimbatore', latitude: 11.0183, longitude: 76.9725 }
    ])
  }

  if (!medicineCount) {
    const byEmail = new Map(users.map((u) => [u.email, u]))
    await Medicine.insertMany([
      { ownerId: byEmail.get('pharmacy@medtrack.app')._id, name: 'Paracetamol 500mg', pharmacyName: 'CityCare Pharmacy', location: 'Coimbatore', latitude: 11.0168, longitude: 76.9558, price: 32, stock: 92, expiryDate: '2026-10-15', activeIngredient: 'paracetamol', dosage: '500mg', isGeneric: false, substitutionGroup: 'paracetamol_500' },
      { ownerId: byEmail.get('medihub@medtrack.app')._id, name: 'PCM 500 Generic', pharmacyName: 'MediHub', location: 'Coimbatore', latitude: 11.0183, longitude: 76.9725, price: 16, stock: 61, expiryDate: '2026-08-12', activeIngredient: 'paracetamol', dosage: '500mg', isGeneric: true, substitutionGroup: 'paracetamol_500' },
      { ownerId: byEmail.get('pharmacy@medtrack.app')._id, name: 'Cetirizine 10mg', pharmacyName: 'CityCare Pharmacy', location: 'Coimbatore', latitude: 11.0168, longitude: 76.9558, price: 45, stock: 9, expiryDate: '2026-05-24', activeIngredient: 'cetirizine', dosage: '10mg', isGeneric: false, substitutionGroup: 'cetirizine_10' },
      { ownerId: byEmail.get('medihub@medtrack.app')._id, name: 'Cetirizine 10mg Generic', pharmacyName: 'MediHub', location: 'Coimbatore', latitude: 11.0183, longitude: 76.9725, price: 22, stock: 43, expiryDate: '2026-09-20', activeIngredient: 'cetirizine', dosage: '10mg', isGeneric: true, substitutionGroup: 'cetirizine_10' },
      { ownerId: byEmail.get('pharmacy@medtrack.app')._id, name: 'Amoxicillin 250mg', pharmacyName: 'CityCare Pharmacy', location: 'Coimbatore', latitude: 11.0168, longitude: 76.9558, price: 85, stock: 0, expiryDate: '2026-06-30', activeIngredient: 'amoxicillin', dosage: '250mg', isGeneric: false, substitutionGroup: 'amoxicillin_250' },
      { ownerId: byEmail.get('medihub@medtrack.app')._id, name: 'Amoxicillin 250mg Generic', pharmacyName: 'MediHub', location: 'Coimbatore', latitude: 11.0183, longitude: 76.9725, price: 49, stock: 26, expiryDate: '2026-07-30', activeIngredient: 'amoxicillin', dosage: '250mg', isGeneric: true, substitutionGroup: 'amoxicillin_250' }
    ])
  }

  if (!courierCount) {
    await Courier.insertMany([
      { name: 'Arun Kumar', phone: '+91 90000 11111', partnerType: 'volunteer', latitude: 11.0205, longitude: 76.9621 },
      { name: 'Priya Express', phone: '+91 90000 22222', partnerType: 'delivery_partner', latitude: 11.0121, longitude: 76.9691 }
    ])
  }
}

app.get('/api/health', async (_, res) => {
  res.json({ ok: true, service: 'MedTrack API', time: new Date().toISOString() })
})

app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password, role, shopName, shopLocation, latitude, longitude } = req.body
    if (!name || !email || !password || !role) return res.status(400).json({ message: 'All fields are required.' })
    if (!['patient', 'pharmacy'].includes(role)) return res.status(400).json({ message: 'Invalid role.' })
    if (role === 'pharmacy' && (!shopName || !shopLocation)) return res.status(400).json({ message: 'Shop name and location required for pharmacy owners.' })
    const existing = await User.findOne({ email: String(email).toLowerCase() })
    if (existing) return res.status(409).json({ message: 'Email already exists.' })

    const user = await User.create({
      name,
      email,
      password,
      role,
      shopName: role === 'pharmacy' ? shopName : null,
      shopLocation: role === 'pharmacy' ? shopLocation : null,
      latitude: role === 'pharmacy' ? parseCoordinate(latitude) : null,
      longitude: role === 'pharmacy' ? parseCoordinate(longitude) : null
    })

    res.status(201).json({ message: 'Registration successful', user: sanitizeUser(user) })
  } catch {
    res.status(500).json({ message: 'Failed to register user.' })
  }
})

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body
    const user = await User.findOne({ email: String(email).toLowerCase(), password })
    if (!user) return res.status(401).json({ message: 'Invalid credentials.' })
    user.lastLoginAt = new Date()
    await user.save()
    res.json({ message: 'Login successful', user: sanitizeUser(user) })
  } catch {
    res.status(500).json({ message: 'Failed to login.' })
  }
})

app.get('/api/medicines', async (req, res) => {
  try {
    const { q = '', location = '', maxPrice, expiryWithinDays, latitude, longitude, radiusKm } = req.query
    const query = {
      name: { $regex: String(q), $options: 'i' },
      location: { $regex: String(location), $options: 'i' }
    }
    if (maxPrice) query.price = { $lte: Number(maxPrice) }

    const coords = latitude && longitude ? { latitude: Number(latitude), longitude: Number(longitude) } : null
    const items = (await Medicine.find(query).sort({ createdAt: -1 }))
      .map((m) => normalizeMedicine(m, coords))
      .filter((m) => (expiryWithinDays ? daysUntil(m.expiryDate) <= Number(expiryWithinDays) : true))
      .filter((m) => (radiusKm && m.distanceKm !== null ? m.distanceKm <= Number(radiusKm) : true))

    res.json({ items })
  } catch {
    res.status(500).json({ message: 'Failed to load medicines.' })
  }
})

app.get('/api/medicines/generic-options', async (req, res) => {
  try {
    const { medicineName = '', maxPrice, latitude, longitude, radiusKm = 20 } = req.query
    if (!medicineName) return res.status(400).json({ message: 'medicineName is required.' })

    const anchor = await Medicine.findOne({ name: { $regex: String(medicineName), $options: 'i' } }).sort({ isGeneric: 1, price: -1 })
    if (!anchor) return res.status(404).json({ message: 'No medicine found for generic substitution.' })

    const coords = latitude && longitude ? { latitude: Number(latitude), longitude: Number(longitude) } : null
    const all = (await Medicine.find({ substitutionGroup: anchor.substitutionGroup, stock: { $gt: 0 } })).map((m) => normalizeMedicine(m, coords))
    const budget = maxPrice ? Number(maxPrice) : null

    const filtered = all.filter((item) => {
      if (budget !== null && item.price > budget) return false
      if (item.distanceKm !== null && Number(radiusKm) > 0 && item.distanceKm > Number(radiusKm)) return false
      return true
    })

    const referenceBrand = filtered.filter((m) => !m.isGeneric).sort((a, b) => b.price - a.price)[0] || normalizeMedicine(anchor, coords)
    const alternatives = filtered
      .filter((m) => m.isGeneric)
      .sort((a, b) => a.price - b.price)
      .map((m) => ({
        ...m,
        comparedBrandPrice: referenceBrand.price,
        savings: Math.max(referenceBrand.price - m.price, 0),
        savingsPercent: Number((((Math.max(referenceBrand.price - m.price, 0)) / referenceBrand.price) * 100 || 0).toFixed(1))
      }))

    res.json({ group: anchor.substitutionGroup, referenceBrand, alternatives, totalAlternatives: alternatives.length })
  } catch {
    res.status(500).json({ message: 'Failed to load generic substitutions.' })
  }
})

app.post('/api/mrn/requests', async (req, res) => {
  try {
    const user = await getCurrentUser(req)
    const { medicineName, patientLocation, patientLatitude, patientLongitude, requiredQuantity = 1, maxPrice } = req.body
    if (!medicineName || !patientLocation) return res.status(400).json({ message: 'medicineName and patientLocation are required.' })

    const pLat = parseCoordinate(patientLatitude)
    const pLng = parseCoordinate(patientLongitude)
    if (Number.isNaN(pLat) || Number.isNaN(pLng)) return res.status(400).json({ message: 'Invalid patient coordinates.' })

    const quantity = Math.max(Number(requiredQuantity) || 1, 1)
    const query = { name: { $regex: String(medicineName), $options: 'i' }, stock: { $gte: quantity } }
    if (maxPrice) query.price = { $lte: Number(maxPrice) }

    const stockItems = await Medicine.find(query)
    if (!stockItems.length) return res.status(404).json({ message: 'No in-stock pharmacy found for this medicine.' })

    const matched = stockItems
      .map((m) => ({ m, d: kmDistance(pLat, pLng, m.latitude, m.longitude) }))
      .sort((a, b) => a.d - b.d)[0]

    const courier = (await Courier.find({ verified: true, isAvailable: true }))
      .map((c) => ({ c, d: kmDistance(c.latitude, c.longitude, matched.m.latitude, matched.m.longitude) }))
      .sort((a, b) => a.d - b.d)[0]?.c

    if (!courier) return res.status(409).json({ message: 'No verified courier is currently available.' })

    const relay = await RelayRequest.create({
      medicineName,
      requiredQuantity: quantity,
      patientId: user?._id || null,
      patientName: user?.name || 'Patient',
      patientLocation,
      patientLatitude: pLat,
      patientLongitude: pLng,
      status: 'courier_assigned',
      matchedMedicineId: matched.m._id,
      pharmacyOwnerId: matched.m.ownerId,
      pharmacyName: matched.m.pharmacyName,
      pharmacyLocation: matched.m.location,
      pharmacyLatitude: matched.m.latitude,
      pharmacyLongitude: matched.m.longitude,
      courierId: courier._id,
      courierName: courier.name,
      courierPhone: courier.phone,
      courierLatitude: courier.latitude,
      courierLongitude: courier.longitude,
      estimatedDistanceKm: Number(matched.d.toFixed(2)),
      timeline: [
        {
          status: 'courier_assigned',
          actor: 'system',
          message: `Courier ${courier.name} assigned. Pickup: ${matched.m.pharmacyName}`,
          latitude: courier.latitude,
          longitude: courier.longitude,
          timestamp: new Date()
        }
      ]
    })

    courier.isAvailable = false
    courier.currentRelayRequestId = relay._id
    await courier.save()

    res.status(201).json({ request: normalizeRelayRequest(relay) })
  } catch {
    res.status(500).json({ message: 'Failed to create relay request.' })
  }
})

app.get('/api/mrn/requests', async (req, res) => {
  try {
    const user = await getCurrentUser(req)
    const query = !user ? {} : user.role === 'pharmacy' ? { pharmacyOwnerId: user._id } : { patientId: user._id }
    const items = await RelayRequest.find(query).sort({ createdAt: -1 }).limit(50)
    res.json({ items: items.map(normalizeRelayRequest) })
  } catch {
    res.status(500).json({ message: 'Failed to load relay requests.' })
  }
})

app.get('/api/mrn/requests/:id', async (req, res) => {
  try {
    const { id } = req.params
    if (!mongoose.Types.ObjectId.isValid(id)) return res.status(404).json({ message: 'Relay request not found.' })
    const item = await RelayRequest.findById(id)
    if (!item) return res.status(404).json({ message: 'Relay request not found.' })
    res.json({ request: normalizeRelayRequest(item) })
  } catch {
    res.status(500).json({ message: 'Failed to load relay request.' })
  }
})

app.patch('/api/mrn/requests/:id/handover-confirm', async (req, res) => {
  try {
    const user = await requirePharmacyOwner(req, res)
    if (!user || user.statusCode) return

    const relay = await RelayRequest.findById(req.params.id)
    if (!relay) return res.status(404).json({ message: 'Relay request not found.' })
    if (String(relay.pharmacyOwnerId) !== String(user._id)) return res.status(403).json({ message: 'Only assigned pharmacy can confirm handover.' })

    const med = await Medicine.findById(relay.matchedMedicineId)
    if (!med) return res.status(404).json({ message: 'Matched medicine not found.' })
    if (med.stock < relay.requiredQuantity) return res.status(409).json({ message: 'Insufficient stock for handover.' })

    med.stock -= relay.requiredQuantity
    await med.save()

    relay.status = 'picked_up'
    relay.handoverConfirmedAt = new Date()
    relay.timeline.push({ status: 'picked_up', actor: 'pharmacy', message: `${relay.pharmacyName} confirmed handover.`, latitude: relay.pharmacyLatitude, longitude: relay.pharmacyLongitude, timestamp: new Date() })
    await relay.save()

    res.json({ request: normalizeRelayRequest(relay) })
  } catch {
    res.status(500).json({ message: 'Failed to confirm handover.' })
  }
})

app.patch('/api/mrn/requests/:id/receipt-confirm', async (req, res) => {
  try {
    const user = await getCurrentUser(req)
    const relay = await RelayRequest.findById(req.params.id)
    if (!relay) return res.status(404).json({ message: 'Relay request not found.' })
    if (relay.patientId && user && String(relay.patientId) !== String(user._id)) return res.status(403).json({ message: 'Only requesting patient can confirm receipt.' })

    relay.status = 'delivered'
    relay.receivedConfirmedAt = new Date()
    relay.timeline.push({ status: 'delivered', actor: 'patient', message: 'Patient confirmed medicine received.', latitude: relay.patientLatitude, longitude: relay.patientLongitude, timestamp: new Date() })
    await relay.save()

    if (relay.courierId) {
      await Courier.findByIdAndUpdate(relay.courierId, {
        isAvailable: true,
        currentRelayRequestId: null,
        latitude: relay.patientLatitude,
        longitude: relay.patientLongitude
      })
    }

    res.json({ request: normalizeRelayRequest(relay) })
  } catch {
    res.status(500).json({ message: 'Failed to confirm receipt.' })
  }
})

app.post('/api/mrn/requests/:id/simulate-step', async (req, res) => {
  try {
    const relay = await RelayRequest.findById(req.params.id)
    if (!relay) return res.status(404).json({ message: 'Relay request not found.' })
    if (relay.status === 'delivered' || relay.status === 'cancelled') return res.json({ request: normalizeRelayRequest(relay) })

    const targetLat = relay.status === 'courier_assigned' ? relay.pharmacyLatitude : relay.patientLatitude
    const targetLng = relay.status === 'courier_assigned' ? relay.pharmacyLongitude : relay.patientLongitude
    const currentLat = relay.courierLatitude ?? relay.pharmacyLatitude
    const currentLng = relay.courierLongitude ?? relay.pharmacyLongitude

    relay.courierLatitude = Number((currentLat + (targetLat - currentLat) * 0.4).toFixed(6))
    relay.courierLongitude = Number((currentLng + (targetLng - currentLng) * 0.4).toFixed(6))
    relay.timeline.push({ status: relay.status, actor: 'system', message: relay.status === 'courier_assigned' ? 'Courier moving to pharmacy.' : 'Courier moving to patient.', latitude: relay.courierLatitude, longitude: relay.courierLongitude, timestamp: new Date() })
    await relay.save()

    if (relay.courierId) {
      await Courier.findByIdAndUpdate(relay.courierId, { latitude: relay.courierLatitude, longitude: relay.courierLongitude })
    }

    res.json({ request: normalizeRelayRequest(relay) })
  } catch {
    res.status(500).json({ message: 'Failed to simulate relay movement.' })
  }
})
app.get('/api/pharmacy/dashboard', async (req, res) => {
  try {
    const user = await getCurrentUser(req)
    const medicines = user?.role === 'pharmacy' ? await Medicine.find({ ownerId: user._id }).sort({ createdAt: -1 }) : await Medicine.find().sort({ createdAt: -1 })
    const sosRequests = await SOSRequest.find().sort({ createdAt: -1 }).limit(50)
    const relayRequests = await RelayRequest.find(user?.role === 'pharmacy' ? { pharmacyOwnerId: user._id } : {}).sort({ createdAt: -1 }).limit(50)
    res.json({ medicines: medicines.map((m) => normalizeMedicine(m)), sosRequests: sosRequests.map(normalizeSOSRequest), relayRequests: relayRequests.map(normalizeRelayRequest), profile: sanitizeUser(user) })
  } catch {
    res.status(500).json({ message: 'Failed to load dashboard.' })
  }
})

app.post('/api/pharmacy/medicines', async (req, res) => {
  try {
    const user = await requirePharmacyOwner(req, res)
    if (!user || user.statusCode) return

    const { name, stock, expiryDate, price, activeIngredient = '', dosage = '', isGeneric = false, substitutionGroup = '' } = req.body
    if (!name || Number.isNaN(Number(stock)) || !expiryDate || Number.isNaN(Number(price))) return res.status(400).json({ message: 'Invalid medicine payload.' })

    const item = await Medicine.create({
      ownerId: user._id,
      name,
      stock: Number(stock),
      expiryDate,
      price: Number(price),
      location: user.shopLocation || 'Unknown',
      latitude: user.latitude ?? null,
      longitude: user.longitude ?? null,
      pharmacyName: user.shopName || user.name,
      activeIngredient: String(activeIngredient).toLowerCase(),
      dosage,
      isGeneric: Boolean(isGeneric),
      substitutionGroup: buildSubstitutionGroup(activeIngredient, dosage, substitutionGroup || name)
    })
    res.status(201).json({ item: normalizeMedicine(item) })
  } catch {
    res.status(500).json({ message: 'Failed to add medicine.' })
  }
})

app.patch('/api/pharmacy/medicines/:id', async (req, res) => {
  try {
    const user = await requirePharmacyOwner(req, res)
    if (!user || user.statusCode) return

    const med = await Medicine.findById(req.params.id)
    if (!med) return res.status(404).json({ message: 'Medicine not found.' })
    if (String(med.ownerId) !== String(user._id)) return res.status(403).json({ message: 'You can only edit your pharmacy inventory.' })

    const { stock, price, expiryDate, activeIngredient, dosage, isGeneric, substitutionGroup } = req.body
    if (stock !== undefined) med.stock = Number(stock)
    if (price !== undefined) med.price = Number(price)
    if (expiryDate) med.expiryDate = expiryDate
    if (activeIngredient !== undefined) med.activeIngredient = String(activeIngredient).toLowerCase()
    if (dosage !== undefined) med.dosage = dosage
    if (isGeneric !== undefined) med.isGeneric = Boolean(isGeneric)
    if (substitutionGroup !== undefined) {
      med.substitutionGroup = buildSubstitutionGroup(activeIngredient ?? med.activeIngredient, dosage ?? med.dosage, substitutionGroup || med.name)
    } else if (activeIngredient !== undefined || dosage !== undefined) {
      med.substitutionGroup = buildSubstitutionGroup(activeIngredient ?? med.activeIngredient, dosage ?? med.dosage, med.substitutionGroup || med.name)
    }
    await med.save()

    res.json({ item: normalizeMedicine(med) })
  } catch {
    res.status(500).json({ message: 'Failed to update medicine.' })
  }
})

app.delete('/api/pharmacy/medicines/:id', async (req, res) => {
  try {
    const user = await requirePharmacyOwner(req, res)
    if (!user || user.statusCode) return

    const med = await Medicine.findById(req.params.id)
    if (!med) return res.status(404).json({ message: 'Medicine not found.' })
    if (String(med.ownerId) !== String(user._id)) return res.status(403).json({ message: 'You can only delete your pharmacy inventory.' })

    await Medicine.findByIdAndDelete(req.params.id)
    res.json({ message: 'Medicine deleted.' })
  } catch {
    res.status(500).json({ message: 'Failed to delete medicine.' })
  }
})
app.get('/api/alerts/expiry', async (_, res) => {
  try {
    const items = (await Medicine.find().sort({ createdAt: -1 })).map((m) => normalizeMedicine(m)).filter((m) => m.expiryWarning)
    res.json({ items })
  } catch {
    res.status(500).json({ message: 'Failed to load expiry alerts.' })
  }
})

app.post('/api/sos', async (req, res) => {
  try {
    const { medicineName, location } = req.body
    if (!medicineName || !location) return res.status(400).json({ message: 'medicineName and location are required.' })
    const request = await SOSRequest.create({ medicineName, location, status: 'Broadcasted to nearby pharmacies' })
    res.status(201).json({ message: 'SOS sent to nearby pharmacies.', request: normalizeSOSRequest(request) })
  } catch {
    res.status(500).json({ message: 'Failed to send SOS.' })
  }
})

app.get('/api/sos', async (_, res) => {
  try {
    const items = await SOSRequest.find().sort({ createdAt: -1 }).limit(50)
    res.json({ items: items.map(normalizeSOSRequest) })
  } catch {
    res.status(500).json({ message: 'Failed to load SOS requests.' })
  }
})

async function startServer() {
  try {
    await mongoose.connect(MONGODB_URI)
    await seedDatabase()
    app.listen(PORT, () => {
      console.log(`MedTrack API running on http://localhost:${PORT}`)
    })
  } catch (error) {
    console.error('Failed to start server:', error.message)
    process.exit(1)
  }
}

startServer()
