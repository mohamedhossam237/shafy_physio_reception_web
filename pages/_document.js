import { Html, Head, Main, NextScript } from 'next/document';

export default function Document() {
  return (
    <Html lang="ar" dir="rtl">
      <Head>
        <link rel="icon" type="image/png" href="/shafy-icon.png" />
        <link rel="shortcut icon" type="image/png" href="/shafy-icon.png" />
        <link rel="apple-touch-icon" href="/shafy-logo.png" />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
