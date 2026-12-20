---
"hermex": patch
---

The registry disk cache now keeps a separate folder for each registry URL, not each host, so two registries on the same host (for example two Artifactory repos) no longer overwrite each other's cached entries and refetch every package on every run. Folder names are the host plus a short hash of the URL, so they stay short and valid on every OS. Existing cache entries are fetched again once after upgrading (#210).
