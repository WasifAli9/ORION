import { BookOpen, Headset, MessageSquare, Shield, WalletCards } from 'lucide-react'

/** Hash destinations shared by landing nav and footer. */
export const SECTION_LINKS = [
  { href: '#how', key: 'navHow', icon: BookOpen },
  { href: '#topics', key: 'navTopics', icon: WalletCards },
  { href: '#trust', key: 'navTrust', icon: Shield },
  { href: '#channels', key: 'navChannels', icon: MessageSquare },
  { href: '#support', key: 'navSupport', icon: Headset },
]
