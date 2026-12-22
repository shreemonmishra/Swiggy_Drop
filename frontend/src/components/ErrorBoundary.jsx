import { Component } from 'react'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, errorMessage: '' }
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected rendering error occurred.'
    }
  }

  componentDidCatch(error, info) {
    console.error('[Crumbly ErrorBoundary]', error, info?.componentStack)
  }

  render() {
    if (!this.state.hasError) return this.props.children

    return (
      <div
        role="alert"
        style={{
          minHeight: '60vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '32px 20px'
        }}
      >
        <div
          style={{
            maxWidth: '460px',
            width: '100%',
            background: '#FFFFFF',
            border: '1px solid #E5E7EB',
            borderRadius: '18px',
            padding: '28px',
            textAlign: 'center',
            boxShadow: '0 20px 44px -18px rgba(17,24,39,0.22)'
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '44px',
              height: '44px',
              borderRadius: '12px',
              background: '#FFF3E8',
              color: '#FC8019',
              fontSize: '22px',
              fontWeight: 900,
              marginBottom: '14px'
            }}
          >
            c
          </span>
          <h2 style={{ margin: '0 0 8px', fontSize: '22px', color: '#111827' }}>
            Something went wrong
          </h2>
          <p style={{ margin: '0 0 18px', fontSize: '14px', color: '#4B5563', lineHeight: 1.5 }}>
            {this.state.errorMessage}
          </p>
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="button button-dark"
              onClick={() => window.location.reload()}
            >
              Reload App
            </button>
            <a
              className="button button-outline"
              href="/"
              onClick={() => this.setState({ hasError: false, errorMessage: '' })}
            >
              Back to Home
            </a>
          </div>
        </div>
      </div>
    )
  }
}
