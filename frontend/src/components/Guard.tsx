import { Component, type ReactNode } from 'react';
import { Failed } from './ui';

/** Catches a fault while drawing, or a page file that did not download, so the screen is never empty. React logs the cause. */
export class Guard extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <div className="mx-auto max-w-[560px] px-4 pt-[20vh]">
        <Failed what="这一页" why="重新加载通常能恢复" retry={() => location.reload()} />
      </div>
    );
  }
}
