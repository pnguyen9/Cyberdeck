/**
 * What a key did: nothing (`unused`); something, its default cancelled (`used`); or something the
 * page around must not also do, its default cancelled and its spreading stopped (`kept`).
 */
export type KeyUse = 'unused' | 'used' | 'kept'
