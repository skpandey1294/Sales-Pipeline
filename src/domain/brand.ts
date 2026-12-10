declare const brandSymbol: unique symbol

/**
 * Nominal ("branded") typing. Prevents accidentally passing an `OwnerId`
 * where a `DealId` is expected, even though both are strings at runtime.
 * Zero runtime cost – the brand only exists in the type system.
 */
export type Brand<T, TBrand extends string> = T & {
  readonly [brandSymbol]: TBrand
}
