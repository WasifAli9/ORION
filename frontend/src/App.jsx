import { useEffect, useState } from 'react'
import ChatWidget from './components/ChatWidget'
import HostPage from './components/HostPage'

export default function App() {
  const [locale, setLocale] = useState('en')
  const [open, setOpen] = useState(false)
  const presentation = new URLSearchParams(window.location.search).get('presentation') === '1'

  useEffect(() => {
    document.documentElement.lang = locale
    document.documentElement.dir = locale === 'ur' ? 'rtl' : 'ltr'
  }, [locale])

  return (
    <>
      <HostPage locale={locale} onLocale={setLocale} onOpenChat={() => setOpen(true)} />
      <ChatWidget
        locale={locale}
        onLocale={setLocale}
        open={open}
        onOpenChange={setOpen}
        presentation={presentation}
      />
    </>
  )
}
