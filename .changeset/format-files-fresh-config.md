---
'ts-repo-utils': patch
---

`formatFiles` reads the Prettier configuration, `.editorconfig` included, as it stands at each call. Prettier caches what it resolves for the life of the process, so a call made after a configuration file was written or edited could format by what an earlier call had seen; Prettier 3.10 also caches each `.editorconfig` path it looked up, found or not, so a file new to such a directory was affected too. Each call now clears Prettier's configuration and plugin caches first, which are the whole process's.
