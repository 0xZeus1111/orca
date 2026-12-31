# Full-screen program: N full coloured redraws, then holds the last picture until a key.
import os, sys, termios, tty
n = int(sys.argv[1]); f = sys.stdin.fileno(); old = termios.tcgetattr(f); tty.setraw(f)
cols, rows = os.get_terminal_size()
w = sys.stdout.write
w('\x1b[?1049h\x1b[?25l')
for k in range(1, n + 1):
    s = '\x1b[H'
    for r in range(1, rows + 1):
        s += f'\x1b[{r};1H\x1b[3{(r + k) % 7 + 1}m' + f'frame {k} row {r} '.ljust(cols - 1, '.#*+'[k % 4]) + '\x1b[0m'
    w(s)
w('\x1b[?25h'); sys.stdout.flush()
os.read(f, 1)
w('\x1b[?1049l'); termios.tcsetattr(f, termios.TCSADRAIN, old)
