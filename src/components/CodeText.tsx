import { Fragment, useMemo } from 'react';
import { highlight } from '../lib/highlight';

export function CodeText({ code, lang }: { code: string; lang: string }) {
  const tokens = useMemo(() => highlight(code, lang), [code, lang]);
  return (
    <>
      {tokens.map((token, index) =>
        token.cls ? (
          <span key={index} className={token.cls}>
            {token.text}
          </span>
        ) : (
          <Fragment key={index}>{token.text}</Fragment>
        ),
      )}
    </>
  );
}
