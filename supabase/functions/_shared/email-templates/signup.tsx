/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'
import { authEmailCopy, type EmailLang } from '../emailLanguage.ts'

import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Preview,
  Text,
} from 'npm:@react-email/components@0.0.22'

interface SignupEmailProps {
  lang?: EmailLang
  siteName: string
  siteUrl: string
  recipient: string
  confirmationUrl: string
  token?: string
}

export const SignupEmail = ({
  siteName,
  siteUrl,
  recipient,
  confirmationUrl,
  token,
  lang = 'en',
}: SignupEmailProps) => {
  const copy = authEmailCopy.signup[lang]
  return (
  <Html lang={lang} dir="ltr">
    <Head>
      <style>{darkModeCss}</style>
    </Head>
    <Preview>{copy.subject}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>{copy.heading}</Heading>
        {token ? (
          <>
            <Text style={text}>{copy.intro}</Text>
            <Text style={code}>{token}</Text>
            <Text style={text}>{lang === 'ru' ? 'Или подтвердите почту кнопкой ниже.' : 'Or confirm your email with the button below.'}</Text>
          </>
        ) : null}
        <Text style={text}>{lang === 'ru' ? 'Спасибо за регистрацию в' : 'Thanks for signing up for'} <Link href={siteUrl} style={link}>{siteName}</Link>!</Text>
        <Text style={text}>{lang === 'ru' ? 'Подтвердите адрес почты' : 'Please confirm your email address'}: <Link href={`mailto:${recipient}`} style={link}>{recipient}</Link></Text>
        <Button className="dm-btn" style={button} href={confirmationUrl}>{copy.button}</Button>
        <Text style={footer}>{copy.footer}</Text>
      </Container>
    </Body>
  </Html>
)
}

export default SignupEmail

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif' }
const container = { padding: '20px 25px' }
const h1 = {
  fontSize: '22px',
  fontWeight: 'bold' as const,
  color: '#000000',
  margin: '0 0 20px',
}
const text = {
  fontSize: '14px',
  color: '#55575d',
  lineHeight: '1.5',
  margin: '0 0 25px',
}
const link = { color: 'inherit', textDecoration: 'underline' }
const button = {
  backgroundColor: '#000000',
  color: '#ffffff',
  fontSize: '14px',
  border: '1px solid #000000',
  borderRadius: '8px',
  padding: '12px 20px',
  textDecoration: 'none',
}
const code = { fontSize: '32px', fontWeight: 'bold' as const, letterSpacing: '8px', color: '#e8453c', margin: '0 0 25px' }
const footer = { fontSize: '12px', color: '#999999', margin: '30px 0 0' }
// Rendered as a text child, which React may HTML-escape: keep this CSS free of >, &, and quotes.
const darkModeCss = `
  @media (prefers-color-scheme: dark) {
    .dm-btn { background-color: #ffffff !important; color: #000000 !important; }
  }
  [data-ogsc] .dm-btn { background-color: #ffffff !important; color: #000000 !important; }
  [data-ogsb] .dm-btn { background-color: #ffffff !important; color: #000000 !important; }
`
