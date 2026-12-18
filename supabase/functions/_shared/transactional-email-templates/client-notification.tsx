import * as React from 'npm:react@18.3.1'
import { Body, Button, Container, Head, Heading, Html, Img, Link, Preview, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface Props {
  heading?: string
  lines?: string[]
  lang?: 'ru' | 'en'
  /** Optional single button under the text, e.g. the payment link. */
  action?: { url?: string; label?: string }
}

// The gym every client trains in. One place to change the address or the map link.
// The pin is written as an escape, not a literal emoji: the deploy step mangles
// 4-byte emoji in source files, which reached clients as black question diamonds.
const GYM = {
  pin: '\u{1F4CD}',
  name: 'Reload Fitness Studio',
  address: 'Eleftherias 119, 3042 Limassol, Cyprus',
  mapsUrl:
    'https://www.google.com/maps/search/?api=1&query=Reload+Fitness+Studio+Eleftherias+119+Limassol',
}

const ClientNotification = ({ heading, lines = [], lang = 'ru', action }: Props) => (
  <Html lang={lang} dir="ltr">
    <Head />
    <Preview>{heading || 'Limassol Fitness'}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Img
          src="https://limassol-fitness.com/__l5e/assets-v1/9d386c1f-bd9b-48a1-8730-80ec7cd44336/lf-email-logo-01.png"
          width="56"
          height="56"
          alt="Limassol Fitness"
          style={logo}
        />
        <Text style={brand}>LIMASSOL FITNESS</Text>
        <Heading style={h1}>{heading || 'Limassol Fitness'}</Heading>
        {lines.filter((l) => l.trim()).map((line, i) => (
          <Text key={i} style={text}>{line}</Text>
        ))}
        {action?.url && action?.label && (
          <Button href={action.url} style={button}>{action.label}</Button>
        )}
        <Text style={address}>
          {GYM.pin} {GYM.name} — {GYM.address}
        </Text>
        <Text style={mapsLine}>
          <Link href={GYM.mapsUrl} style={link}>
            {lang === 'ru' ? 'Открыть в Google Картах' : 'Open in Google Maps'}
          </Link>
        </Text>
        <Text style={footer}>
          <Link href="https://limassol-fitness.com" style={link}>limassol-fitness.com</Link>
        </Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: ClientNotification,
  subject: (d: Record<string, any>) => d.subject || d.heading || 'Limassol Fitness',
  displayName: 'Уведомление клиенту',
  // Booking, schedule and account notices are records the client needs, not a
  // newsletter: no unsubscribe footer, no bulk-mail marking.
  essential: true,
  previewData: {
    heading: 'Запись подтверждена!',
    lines: ['📅 пн, 14 дек.', '🕐 10:00'],
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Inter, Arial, sans-serif' }
const logo = { borderRadius: '12px', display: 'block' as const, margin: '0 0 14px' }
const container = { padding: '24px 28px', maxWidth: '520px' }
const brand = { fontSize: '13px', letterSpacing: '3px', fontWeight: 'bold' as const, color: '#e8453c', margin: '0 0 16px' }
const h1 = { fontSize: '22px', fontWeight: 'bold' as const, color: '#111111', margin: '0 0 18px' }
const text = { fontSize: '15px', color: '#333333', lineHeight: '1.5', margin: '0 0 10px' }
const button = { backgroundColor: '#131211', color: '#F6F3EA', fontSize: '15px', fontWeight: 'bold' as const, borderRadius: '10px', padding: '13px 22px', margin: '8px 0 6px', textDecoration: 'none' }
const address = { fontSize: '14px', color: '#333333', lineHeight: '1.5', margin: '18px 0 4px' }
const mapsLine = { fontSize: '14px', margin: '0 0 10px' }
const footer = { fontSize: '12px', color: '#999999', margin: '28px 0 0' }
const link = { color: '#e8453c' }
