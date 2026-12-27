// Words for what a site may use (src/main/sitePermissions.js).
import { t } from '../i18n'
import { Bell, Camera, ClipboardPaste, MapPin, Mic, MonitorUp, Music } from 'lucide-vue-next'

export const SITE_ICONS = { microphone: Mic, camera: Camera, geolocation: MapPin, notifications: Bell, 'clipboard-read': ClipboardPaste, midi: Music, screen: MonitorUp }
export const SITE_KINDS = ['microphone', 'camera', 'geolocation', 'notifications', 'clipboard-read', 'midi']
// Always listed for a site; the others once they were answered.
export const MAIN_KINDS = ['microphone', 'camera', 'geolocation', 'notifications']

export function kindName(kind) {
  switch (kind) {
    case 'microphone':
      return t('browser.site.kind.microphone', 'Microphone')
    case 'camera':
      return t('browser.site.kind.camera', 'Camera')
    case 'geolocation':
      return t('browser.site.kind.location', 'Location')
    case 'notifications':
      return t('browser.site.kind.notifications', 'Notifications')
    case 'clipboard-read':
      return t('browser.site.kind.clipboard', 'Clipboard')
    case 'midi':
      return t('browser.site.kind.midi', 'MIDI devices')
    default:
      return t('browser.site.kind.screen', 'Screen sharing')
  }
}
// "meet.google.com wants to": use your microphone
export function kindAsk(kind) {
  switch (kind) {
    case 'microphone':
      return t('browser.site.ask.microphone', 'Use your microphone')
    case 'camera':
      return t('browser.site.ask.camera', 'Use your camera')
    case 'geolocation':
      return t('browser.site.ask.location', 'Know your location')
    case 'notifications':
      return t('browser.site.ask.notifications', 'Show notifications')
    case 'clipboard-read':
      return t('browser.site.ask.clipboard', 'See the text and images you copied')
    default:
      return t('browser.site.ask.midi', 'Use your MIDI devices')
  }
}
export function valueName(value) {
  if (value === 'allow') return t('browser.site.value.allow', 'Allow')
  if (value === 'deny') return t('browser.site.value.deny', 'Block')
  return t('browser.site.value.ask', 'Ask')
}
// What is being recorded, for the address bar's badge.
export function inUseText(kinds) {
  const mic = kinds.includes('microphone')
  const cam = kinds.includes('camera')
  if (kinds.includes('screen')) return t('browser.site.inUse.screen', 'Sharing your screen')
  if (mic && cam) return t('browser.site.inUse.both', 'Camera and microphone on')
  return cam ? t('browser.site.inUse.camera', 'Camera on') : t('browser.site.inUse.microphone', 'Microphone on')
}
export function hostName(origin) {
  return String(origin || '').replace(/^https?:\/\//, '')
}
export function osDeniedText(kinds) {
  return kinds.includes('microphone')
    ? t('browser.site.osMicrophone', 'Your computer blocks the microphone for desktop apps. Allow it in its privacy settings (Windows: Settings > Privacy & security > Microphone).')
    : t('browser.site.osCamera', 'Your computer blocks the camera for desktop apps. Allow it in its privacy settings (Windows: Settings > Privacy & security > Camera).')
}
