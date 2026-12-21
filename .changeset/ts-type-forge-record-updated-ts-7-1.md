---
'ts-type-forge': patch
---

`RecordUpdated` type-checks under TypeScript 7.1, which reported TS2344 in `record-path.d.mts`: the helpers it delegates to after narrowing `R` to a tuple or a record no longer ask the narrowed `R` to accept the path again, a constraint TypeScript 7.1 cannot prove. Each helper already checks every step of the path as it takes it, so what `RecordUpdated` gives is unchanged.
