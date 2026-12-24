async page => {
  // Run with playwright-cli on the local app or a local HashPanel fixture.
  await page.context().route('**/*', route => {
    const url = new URL(route.request().url())
    return ['127.0.0.1', 'localhost'].includes(url.hostname) ? route.continue() : route.abort()
  })
  const region = page.getByRole('region', { name: 'Hash · SHA-1 / 256 / 384 / 512', exact: true })
  const message = page.getByRole('textbox', { name: 'Message', exact: true })
  await region.waitFor()
  await page.locator('input[type=file]').setInputFiles({ name: 'tiny.txt', mimeType: 'text/plain', buffer: Buffer.from('abc') })
  await page.waitForFunction(() => document.querySelector('[role=region] code')?.textContent === 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  const hex = await region.locator('code').allTextContents()
  await page.getByRole('button', { name: 'base64', exact: true }).click()
  const base64 = await region.locator('code').allTextContents()
  await page.getByRole('button', { name: 'hex', exact: true }).click()
  const hexAgain = await region.locator('code').allTextContents()
  const expectedBase64 = hex.map(value => Buffer.from(value, 'hex').toString('base64'))
  if (hex.length !== 4 || JSON.stringify(base64) !== JSON.stringify(expectedBase64) || JSON.stringify(hexAgain) !== JSON.stringify(hex)) throw new Error('file encoding did not follow selection')

  await message.fill('')
  await page.evaluate(() => {
    window.pendingDigests = []
    window.originalDigest = crypto.subtle.digest
    crypto.subtle.digest = () => {
      const job = Promise.withResolvers()
      window.pendingDigests.push(job)
      return job.promise
    }
  })
  try {
    await message.fill('old')
    await message.fill('')
    for (let i = 0; i < 4; i++) await page.evaluate(async () => {
      const job = window.pendingDigests.shift()
      if (!job) throw new Error('expected pending old text digest')
      job.resolve(new Uint8Array([9]).buffer)
      await Promise.resolve()
    })
    if (await region.locator('code').count()) throw new Error('cleared input restored obsolete digests')

    await page.locator('input[type=file]').setInputFiles({ name: 'older.txt', mimeType: 'text/plain', buffer: Buffer.from('old file') })
    await page.waitForFunction(() => window.pendingDigests.length === 1)
    await page.evaluate(() => { window.olderDigest = window.pendingDigests.shift() })
    await message.fill('new')
    for (let i = 0; i < 4; i++) await page.evaluate(async () => {
      const job = window.pendingDigests.shift()
      if (!job) throw new Error('expected pending new text digest')
      job.resolve(new Uint8Array([0, 1, 254, 255]).buffer)
      await Promise.resolve()
    })
    await page.waitForFunction(() => document.querySelector('[role=region] code')?.textContent === '0001feff')
    const newerText = await region.locator('code').allTextContents()
    await page.evaluate(async () => { window.olderDigest.resolve(new Uint8Array([9]).buffer); await Promise.resolve() })
    for (let i = 1; i < 4; i++) await page.evaluate(async () => {
      const job = window.pendingDigests.shift()
      if (!job) throw new Error('expected pending old file digest')
      job.resolve(new Uint8Array([9]).buffer)
      await Promise.resolve()
    })
    if (JSON.stringify(await region.locator('code').allTextContents()) !== JSON.stringify(newerText) || (await region.innerText()).includes('older.txt')) throw new Error('older file replaced newer text')
    return { fileEncoding: 'hex/base64/hex correct for all algorithms', clearedText: 'no obsolete digest', olderFile: 'discarded' }
  } finally {
    await page.evaluate(() => {
      crypto.subtle.digest = window.originalDigest
      delete window.originalDigest
      delete window.pendingDigests
      delete window.olderDigest
    })
  }
}
