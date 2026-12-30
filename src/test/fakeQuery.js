// postgrest-js's query builder is chainable AND awaitable at any point in the chain. This fake does the same, and writes down
// what it was asked: the columns, the `in` list, the `eq`, the values written. `result` may be a function of that log.
export function query(result, log = {}) {
  const chain = {
    select: (columns) => ((log.selects ??= []).push(columns), chain),
    eq: (...args) => ((log.eqs ??= []).push(args), chain),
    in: (column, values) => ((log.ins ??= []).push([column, values]), chain),
    order: () => chain,
    insert: () => chain,
    update: (values) => ((log.updates ??= []).push(values), chain),
    delete: () => ((log.deletes = (log.deletes ?? 0) + 1), chain),
    single: () => chain,
    then: (resolve, reject) => Promise.resolve(typeof result === 'function' ? result(log) : result).then(resolve, reject),
  }
  return chain
}
