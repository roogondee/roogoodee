// On Vercel a promise left running after the response is sent is frozen with
// the function, so `void sendSomething()` often never completes. Route
// handlers collect that work and wait for it here before returning — but
// never longer than `ms`, so a slow third party cannot hold the visitor's
// response hostage. Rejections are swallowed; the senders log their own.
export async function settleWithin(work: Array<Promise<unknown>>, ms = 4000): Promise<void> {
  if (work.length === 0) return
  let timer: ReturnType<typeof setTimeout> | undefined
  const cap = new Promise<void>(resolve => { timer = setTimeout(resolve, ms) })
  await Promise.race([Promise.allSettled(work).then(() => undefined), cap])
  if (timer) clearTimeout(timer)
}
