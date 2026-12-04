import { Fragment } from 'react'

// Puts elements into a translated sentence: rich('Email {email}.', { email: <Email /> })
export function rich(text, nodes) {
  return text.split(/(\{\w+\})/).map((part, i) => (
    <Fragment key={i}>{nodes[part.slice(1, -1)] && part.startsWith('{') ? nodes[part.slice(1, -1)] : part}</Fragment>
  ))
}
