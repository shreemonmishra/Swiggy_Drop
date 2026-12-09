import mongoose from 'mongoose'

export async function connectDatabase() {
  if (!process.env.MONGODB_URI) {
    console.log('MongoDB URI not configured — using in-memory demo data')
    return false
  }
  try {
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 3000 })
    console.log('MongoDB connected')
    return true
  } catch (error) {
    console.warn(`MongoDB unavailable (${error.message}); using in-memory demo data`)
    return false
  }
}
