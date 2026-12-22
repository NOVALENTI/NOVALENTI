# Security

Found a problem? Email [valentinoherreraofficial@gmail.com](mailto:valentinoherreraofficial@gmail.com) with a link and the steps to repeat it. Please don’t open a public issue until it’s fixed, and don’t test against other people’s data.

## How the Workbench is protected

- It is a static site. There is no server code, account, database or stored visitor data to break into.
- A content policy in `index.html` allows only the site’s own scripts, and blocks connections to any other address.
- Files and text from visitors are treated as text. `workbench/e2e/e5.cjs` feeds hostile input to every application after each change, in three browser engines.
- The site has no third-party runtime code. Build actions are pinned to exact versions and can only read the repository.

## Personal information

`tools/privacy_check.py` looks for phone numbers, addresses, ID and card numbers, keys and unexpected email addresses in every file and commit. It runs on GitHub after each push. To also run it before a push leaves your computer:

```
git config core.hooksPath .githooks
```

It reports where a problem is, never the value.
