import { AlertCircle, LoaderCircle, RotateCcw } from 'lucide-react'

export function ApiState({
  loading,
  error,
  onRetry,
}: {
  loading: boolean
  error: string | null
  onRetry: () => void
}) {
  if (loading) {
    return (
      <div className="card flex items-center gap-3 text-sm text-mute" role="status">
        <LoaderCircle size={18} className="animate-spin text-blue" />
        Connecting to the local research API…
      </div>
    )
  }
  if (error) {
    return (
      <div className="card flex flex-wrap items-center justify-between gap-4 border-down/20" role="alert">
        <div className="flex min-w-0 items-start gap-3">
          <AlertCircle size={18} className="mt-0.5 shrink-0 text-down" />
          <div>
            <p className="font-semibold">Research API unavailable</p>
            <p className="mt-1 break-words text-sm text-mute">{error}</p>
          </div>
        </div>
        <button type="button" className="btn-secondary shrink-0" onClick={onRetry}>
          <RotateCcw size={15} /> Retry
        </button>
      </div>
    )
  }
  return null
}

export function InlineError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p className="rounded-xl border border-down/20 bg-down/5 p-3 text-sm text-down" role="alert">
      {message}
    </p>
  )
}
