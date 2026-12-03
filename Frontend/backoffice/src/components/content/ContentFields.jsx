import { useState } from 'react'
import { uploadFileFromPc } from '../../utils/uploadFile'
import UploadProgressBar from '../ui/UploadProgressBar'

/* Champs de formulaire partagés par Contenu Accueil et Pages (Apparence). */

export function Label({ children }) {
  return (
    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
      {children}
    </label>
  )
}

export function Input({ className = '', ...props }) {
  return (
    <input
      className={`w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm font-semibold focus:ring-2 focus:ring-brand focus:border-brand outline-none transition-all ${className}`}
      {...props}
    />
  )
}

export function TextArea({ className = '', ...props }) {
  return (
    <textarea
      className={`w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm font-semibold focus:ring-2 focus:ring-brand focus:border-brand outline-none transition-all min-h-[96px] resize-y ${className}`}
      {...props}
    />
  )
}

export function SectionCard({ icon, title, hint, children }) {
  return (
    <section className="bg-white rounded-custom border border-slate-200 p-6 shadow-sm">
      <div className="flex items-start gap-3 mb-6">
        <span className="material-symbols-outlined text-brand">{icon}</span>
        <div>
          <h3 className="text-lg font-bold text-slate-800 font-heading">{title}</h3>
          {hint && <p className="text-xs text-slate-500 mt-1">{hint}</p>}
        </div>
      </div>
      {children}
    </section>
  )
}

export function ImageField({ label, value, onChange }) {
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)

  const processFile = async (file) => {
    if (!file || uploading) return
    setUploading(true)
    setProgress(0)
    try {
      const url = await uploadFileFromPc(file, 'appearance', { onProgress: setProgress })
      if (url) onChange(url)
    } finally {
      setUploading(false)
      setProgress(0)
    }
  }

  return (
    <div>
      <Label>{label}</Label>
      <div
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          processFile(e.dataTransfer.files?.[0])
        }}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        className={`border-2 border-dashed rounded-xl p-4 text-center ${
          dragging ? 'border-brand bg-brand/5' : 'border-slate-200'
        }`}
      >
        {uploading ? (
          <div className="max-w-[220px] mx-auto py-2">
            <UploadProgressBar progress={progress} />
          </div>
        ) : value ? (
          <div className="space-y-3">
            <img src={value} alt="" className="h-36 w-full object-cover rounded-lg" />
            <div className="flex justify-center gap-2">
              <label className="px-3 py-1.5 text-[10px] font-bold text-white bg-btn rounded-lg cursor-pointer hover:bg-btn-dark">
                Changer
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    processFile(e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() => onChange('')}
                className="px-3 py-1.5 text-[10px] font-bold text-red-500 border border-red-200 rounded-lg hover:bg-red-50"
              >
                Supprimer
              </button>
            </div>
          </div>
        ) : (
          <label className="block cursor-pointer py-4">
            <span className="material-symbols-outlined text-3xl text-slate-300">add_photo_alternate</span>
            <p className="text-[11px] text-slate-500 mt-2">Glissez-déposez ou cliquez pour ajouter une image</p>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                processFile(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </label>
        )}
      </div>
    </div>
  )
}

export function Hint({ children }) {
  return <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">{children}</p>
}

