import { CheckCircle2, X } from 'lucide-react'
import { useStore } from '../context/StoreContext'

export default function Toast() {
  const { toast } = useStore()
  if (!toast) return null
  return <div className={`toast toast-${toast.type}`}><CheckCircle2 size={18} /><span>{toast.message}</span><X size={15} /></div>
}
