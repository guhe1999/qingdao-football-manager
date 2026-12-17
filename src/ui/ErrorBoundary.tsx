import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle, RotateCcw } from 'lucide-react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  detail: string
}

export class ErrorBoundary extends Component<Props, State> {
  override state: State = { hasError: false, detail: '' }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, detail: error.message || '未知界面异常' }
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    void error
    void info
  }

  override render() {
    if (!this.state.hasError) return this.props.children
    return (
      <div className="setup">
        <div className="panel pad stack" role="alert">
          <AlertTriangle size={34} className="gold" />
          <h2>界面渲染遇到异常</h2>
          <p>本地存档已受保护，未执行破坏性写入。请重新载入页面继续征战岛城联赛。</p>
          {this.state.detail && <small className="disclaimer">{this.state.detail}</small>}
          <button
            type="button"
            className="primary"
            onClick={() => window.location.reload()}
          >
            <RotateCcw size={16} /> 重新载入
          </button>
        </div>
      </div>
    )
  }
}
