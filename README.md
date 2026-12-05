# Claude Release Review

Check a release note draft against the Git commit subjects. Claude flags claims the subjects cannot support and user-visible changes the draft misses.

## Usage

Use Node.js 22.18 or newer and set `ANTHROPIC_API_KEY` to a workspace-scoped Claude API key. Run this command from the tool's checkout. [Claude API keys](https://platform.claude.com/keys/api-keys)

```sh
git -C /path/to/project log -10 --format=%s | node review.mts /path/to/release-notes.md
```

Use the same commit range that you used for the draft. The script sends the draft and commit subjects to the Claude API and prints the review to standard output. Set `ANTHROPIC_MODEL` to use a different Claude model.

[MIT License](LICENSE)
