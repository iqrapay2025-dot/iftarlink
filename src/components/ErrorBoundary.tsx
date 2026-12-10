import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
  resetKey?: string
}

interface State {
  hasError: boolean
  message: string
}

declare global {
  interface Window {
    __IFTARLINK_REPORT_ERROR__?: (error: Error, info?: ErrorInfo) => void
  }
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Unexpected application error' }
  }

  componentDidUpdate(prevProps: Props) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, message: '' })
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[IftarLink ErrorBoundary]', error, info)
    if (typeof window !== 'undefined' && typeof window.__IFTARLINK_REPORT_ERROR__ === 'function') {
      try {
        window.__IFTARLINK_REPORT_ERROR__(error, info)
      } catch {
        // Ignore error reporter failures
      }
    }
  }

  render() {
    if (!this.state.hasError) return this.props.children
    return (
      <div className="min-h-screen bg-ivory-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-sand-200 rounded-xl p-6 text-center space-y-4 shadow-sm">
          <p className="font-display text-2xl font-semibold text-pine-950">Something went wrong</p>
          <p className="text-sm text-muted">
            We hit an unexpected issue while loading this page. Your saved records are safe.
          </p>
          {import.meta.env.DEV && this.state.message && (
            <p className="text-xs font-mono text-clay-600 bg-clay-50 rounded-md px-3 py-2 break-words">
              {this.state.message}
            </p>
          )}
          <div className="flex flex-wrap justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-full bg-pine-800 text-white text-sm font-semibold hover:bg-pine-900"
            >
              Reload page
            </button>
            <a
              href="/"
              className="px-4 py-2 rounded-full border border-sand-300 text-ink text-sm font-semibold hover:bg-ivory-50"
            >
              Go to home
            </a>
          </div>
        </div>
      </div>
    )
  }
}
