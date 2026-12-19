// Stands in for an npm package's type definitions. They are not Sumi code, so
// they may say `any` where Sumi code cannot (banned-syntax/no-any reads only
// the sources it checks): `loose` is typed `any`, and `parse` returns `any`.
export declare const loose: any;

export declare const parse: (text: string) => any;
