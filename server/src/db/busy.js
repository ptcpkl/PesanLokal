// Never replay writes or authentication requests after a connection failure.
export function databaseBusy(error, res) {
  for (let e = error, depth = 0; e && depth < 5; e = e.cause, depth++) {
    if (e.code !== '53300' && !/EMAXCONNSESSION|MaxClientsInSessionMode/i.test(e.message ?? '')) continue;
    console.error('PostgreSQL connection capacity reached:', e.code ?? 'EMAXCONNSESSION');
    res.set('Retry-After', '5').status(503).json({
      code: 'DATABASE_BUSY', message: 'Layanan sedang sibuk. Coba lagi dalam beberapa detik.',
    });
    return true;
  }
  return false;
}
