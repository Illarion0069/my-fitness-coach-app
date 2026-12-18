import * as React from 'npm:react@18.3.1'
import { Body, Container, Head, Heading, Html, Img, Preview, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface Props { code?: string }

const EmailVerificationCode = ({ code = '' }: Props) => (
  <Html lang="ru" dir="ltr">
    <Head />
    <Preview>Код подтверждения: {code}</Preview>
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
        <Heading style={h1}>Подтвердите почту</Heading>
        <Text style={text}>Введите этот код в личном кабинете. Он действует 15 минут.<br />Enter this code in your account. It is valid for 15 minutes.</Text>
        <Text style={codeStyle}>{code}</Text>
        <Text style={footer}>Если вы не запрашивали код, просто проигнорируйте письмо.</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: EmailVerificationCode,
  subject: 'Код подтверждения почты — Limassol Fitness',
  displayName: 'Код подтверждения почты',
  // The client needs this code to finish signing in: no unsubscribe footer.
  essential: true,
  previewData: { code: '482913' },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Inter, Arial, sans-serif' }
const logo = { borderRadius: '12px', display: 'block' as const, margin: '0 0 14px' }
const container = { padding: '24px 28px', maxWidth: '520px' }
const brand = { fontSize: '13px', letterSpacing: '3px', fontWeight: 'bold' as const, color: '#e8453c', margin: '0 0 16px' }
const h1 = { fontSize: '22px', fontWeight: 'bold' as const, color: '#111111', margin: '0 0 18px' }
const text = { fontSize: '15px', color: '#333333', lineHeight: '1.5', margin: '0 0 18px' }
const codeStyle = { fontSize: '34px', fontWeight: 'bold' as const, letterSpacing: '8px', color: '#e8453c', margin: '0 0 22px' }
const footer = { fontSize: '12px', color: '#999999', margin: '24px 0 0' }
