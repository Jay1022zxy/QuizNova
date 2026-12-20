import { Capacitor, registerPlugin } from '@capacitor/core'

const offlineTranslation = registerPlugin<{
  translate(options: { texts: string[] }): Promise<{ translations: string[] }>
}>('OfflineTranslation')

type LanguagePair = { sourceLanguage: string; targetLanguage: string }
type BrowserTranslator = {
  availability(pair: LanguagePair): Promise<string>
  create(pair: LanguagePair): Promise<{ translate(text: string): Promise<string>; destroy(): void }>
}

export const usesAndroidTranslation = Capacitor.getPlatform() === 'android'

export function hasEnglish(text: string) {
  return /[a-z]{2,}/i.test(text) && (!/[\u3400-\u9fff]/.test(text) || /[a-z]{2,}\s+[a-z]{2,}/i.test(text))
}

export async function translateEnglish(texts: string[]) {
  if (usesAndroidTranslation) return (await offlineTranslation.translate({ texts })).translations
  const browser = (globalThis as typeof globalThis & { Translator?: BrowserTranslator }).Translator
  const pair = { sourceLanguage: 'en', targetLanguage: 'zh' }
  if (!browser || await browser.availability(pair) === 'unavailable') {
    throw new Error('当前浏览器不支持本地翻译，可在题境安卓版使用。')
  }
  const translator = await browser.create(pair)
  try {
    const translations: string[] = []
    for (const text of texts) translations.push(await translator.translate(text))
    return translations
  } finally {
    translator.destroy()
  }
}
