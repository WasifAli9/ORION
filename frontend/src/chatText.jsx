import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

const components = {
  a: ({ node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" />,
  table: ({ node, ...props }) => (
    <div className="chat-table" tabIndex={0}>
      <table {...props} />
    </div>
  ),
}

export function ChatText({ text }) {
  return (
    <div className="chat-text" dir="auto">
      <Markdown remarkPlugins={[remarkGfm]} disallowedElements={['img']} components={components}>
        {String(text || '')}
      </Markdown>
    </div>
  )
}
