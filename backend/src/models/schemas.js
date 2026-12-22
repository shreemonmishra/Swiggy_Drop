// Persistence-ready Mongoose schema blueprints (9 collections).
// Prototype routes currently run on in-memory state (backend/src/utils/seedData.js)
// so demos work zero-config without requiring a live MongoDB instance.
import mongoose from 'mongoose'

const options = { timestamps: true }
export const User = mongoose.model('User', new mongoose.Schema({ name: { type: String, required: true }, email: { type: String, unique: true, lowercase: true }, phone: String, passwordHash: String, role: { type: String, enum: ['customer', 'admin', 'restaurant'], default: 'customer' }, addresses: [{ label: String, value: String }] }, options))
export const Food = mongoose.model('Food', new mongoose.Schema({ restaurantId: String, name: String, category: String, price: Number, description: String, image: String, veg: Boolean, rating: Number, available: { type: Boolean, default: true } }, options))
export const Restaurant = mongoose.model('Restaurant', new mongoose.Schema({ name: String, cuisines: [String], rating: Number, reviews: Number, deliveryTime: Number, priceForTwo: Number, area: String, offer: String, image: String, veg: Boolean, ownerId: String, description: String }, options))
export const Address = mongoose.model('Address', new mongoose.Schema({ userId: String, label: String, value: String, isDefault: Boolean }, options))
export const Cart = mongoose.model('Cart', new mongoose.Schema({ userId: String, restaurantId: String, items: [{ foodId: String, name: String, price: Number, quantity: Number }] }, options))
export const Order = mongoose.model('Order', new mongoose.Schema({ userId: String, restaurantId: String, items: Array, address: String, total: Number, paymentMethod: String, paymentStatus: String, status: String, eta: Number }, options))
export const Coupon = mongoose.model('Coupon', new mongoose.Schema({ code: { type: String, unique: true }, type: String, value: Number, minOrder: Number, maxDiscount: Number, expiresAt: Date, usageLimit: Number }, options))
export const Payment = mongoose.model('Payment', new mongoose.Schema({ orderId: String, provider: String, providerOrderId: String, signatureVerified: Boolean, amount: Number, status: String }, options))
export const Review = mongoose.model('Review', new mongoose.Schema({ userId: String, restaurantId: String, foodId: String, rating: Number, comment: String }, options))
