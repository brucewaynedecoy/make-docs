#!/bin/sh
# W35 R0 P6 T1: a harmless probe for the hook contract of one agent tool.
# An agent tool runs this file as a hook command. It changes nothing. It appends one record to a log file:
# the event name, the time, the exit code that it returns, and the byte count of the JSON on its input.
# With a file as the third argument, it prints the text of that file, so a run can show how the tool uses the output.
#
# Arguments: $1 the event name; $2 the log file, outside the project; $3 a file whose text goes to standard output,
# or "-"; $4 the exit code to return; $5 a text for standard error, or "-".
IN=$(cat)
printf 'EVENT=%s TIME=%s EXIT=%s STDIN_BYTES=%s\n' "$1" "$(date -u +%FT%TZ)" "$4" "${#IN}" >> "$2"
printf 'STDIN=%s\n' "$IN" >> "$2"
[ "$3" = - ] || cat "$3"
[ "$5" = - ] || printf '%s\n' "$5" >&2
exit "$4"
