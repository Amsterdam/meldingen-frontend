### Git hooks in GUI clients

Some Git clients may not inherit your terminal's `PATH`. If committing
fails with `.husky/pre-commit: npx: command not found`, make Node.js and `npx`
available through Husky's user-level startup file, `~/.config/husky/init.sh`
(or `$XDG_CONFIG_HOME/husky/init.sh` if configured).

Find the directory containing `npx` in your terminal:

```sh
dirname "$(command -v npx)"
```

Add that directory to `PATH` in the startup file, preserving any existing contents.
For example, for an installation in `/usr/local/bin`:

```sh
export PATH="/usr/local/bin:$PATH"
```

If you use nvm, initialize it in the startup file instead:

```sh
export NVM_DIR="$HOME/.nvm"
[ ! -s "$NVM_DIR/nvm.sh" ] || . "$NVM_DIR/nvm.sh"
```

Retry the commit after saving the file. Do not disable the Git hooks to work around
this error.
