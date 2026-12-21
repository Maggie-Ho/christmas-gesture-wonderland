"""Original 31-second chamber waltz. The rest before the second movement is the tap point."""
import numpy as np, subprocess as sp
from pathlib import Path
root=Path(__file__).resolve().parents[1]
work=root/'output/film'
rate=44100
N=31*rate
mix=np.zeros((N,2))
rng=np.random.default_rng(2312)
def put(t,x,vol,pan):
 start=round(t*rate);x=x[:max(0,N-start)]
 if len(x):mix[start:start+len(x),:]+=x[:,None]*vol*np.array([[1-pan,1+pan]])
def voice(t,n,vol=.1,kind='bell',length=2,pan=0):
 f=440*2**((n-69)/12)
 a=np.arange(int(rate*length))/rate
 x=a*f*np.pi*2
 if kind=='strings':
  v=x+.29*np.sin(32*a)+.05*np.sin(26*a)
  wave=sum(np.sin(j*v+v*c+.43*j+c*50)/j**1.65 for j in range(1,6) for c in [-.0022,.002])
  wave*=np.sin(np.pi*a/length)**.81
 elif kind=='harp':
  wave=(np.sin(x)+.42*np.sin(2.001*x)*np.exp(-3*a)+.18*np.sin(3.011*x)*np.exp(-5*a))*np.exp(-2.6*a)
 else:
  wave=(np.sin(x)+.39*np.sin(2.003*x)*np.exp(-4*a)+.23*np.sin(3.89*x)*np.exp(-7*a)+.12*np.sin(5.42*x)*np.exp(-14*a))*np.exp(-2*a)
 wave*=np.minimum(1,a*140)*np.minimum(1,(length-a)*6)
 put(t,wave,vol,pan)
def wind(t,l,vol,pan):
 a=np.linspace(0,1,int(l*rate))
 r=rng.normal(size=len(a))
 tone=np.convolve(r,np.ones(60)/24,mode='same')
 put(t,tone*pow(np.sin(np.pi*a),3),vol,pan)
def sweep(t,notes,d=.085,volume=.075):
 for i,n in enumerate(notes):voice(t+i*d,n,volume,'bell',1.8,i/len(notes)*.66-.33)
D=[50,57,62,66];G=[43,55,59,62];B=[47,54,59,62];A=[45,52,57,61];E=[40,52,55,59];F=[42,54,57,61]
for t0,beat,chords,mel in [
(0,.51,[D,G,B,A,G,D,E,A],[[78,81],[83,81],[78,74],[76,73],[79,83],[86,85],[83,79],[81]]),
(12.85,.50,[B,A,G,D,E,B,G,A,B,F,G,D],[[74,78],[76,81],[83,86],[90,88],[86,83],[81,78],[79,83],[85,88],[90,86],[85,81],[83,88],[86]])]:
 for i,ch in enumerate(chords):
  start=t0+3*i*beat
  for j,n in enumerate(ch):voice(start+j*.018,n,.036 if not j else .029,'strings',2.38,[-.1,.24,-.31,.13][j])
  voice(start,ch[0]-12,.122,'harp',1.9)
  for j in range(6):
   voice(start+j*beat*.5,ch[[0,1,2,3,2,1][j]]+12,.052 if j%2 else .077,'harp',1.4,.21*(-1)**j)
  for j,n in enumerate(mel[i]):
   voice(start+j*beat*1.86,n,.131 if j==0 else .094,'bell',2.1)
   voice(start+j*beat*1.86,n-12,.051,'strings',1.34,-.29)
for t in [.08,5.73,9.6,13.55,17.7,25.95]:
 sweep(t,[74,78,81,86,90,93] if t!=5.73 else [88,85,81,76],.092,.055)
for t in [4.12,4.41]:voice(t,81,.04,'bell',1.3,-.32)
for t in [6.94,7.46,7.97,8.46,8.97,9.49]:
 sweep(t,[97,102,104],.046,.021)
for t,l,v in [(.2,2,.057),(3.7,1.5,.051),(5.2,1.47,.073),(8,2.24,.074),(10.7,1.45,.038),(13.56,2.6,.088),(16.4,2.3,.041),(24.5,2.6,.084)]:
 wind(t,l,v,-.43);wind(t+.2,l,v,.43)
for t in [11.54,15.06,25.46,26.96,28.7,29.91]:
 voice(t,33,.13,'harp',1.35);wind(t,.6,.066,.12)
for n in range(2):
 for delay,vol in [(.111,.15),(.23,.1),(.34,.065),(.53,.045)]:
  k=int((delay+.024*n)*rate);mix[k:,n]+=mix[:-k,1-n]*vol
a=np.arange(N)/rate
mix*=(np.minimum(1,np.abs(a-12.85)/.84)*np.minimum(1,(31-a)/1.28))[:,None]
x=np.tanh(mix*1.32)
sp.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar','44100','-ac','2','-i','-','-i',str(work/'silent.mp4'),'-c:v','copy','-c:a','aac','-b:a','160k','-movflags','+faststart',str(root/'templates/winter-night/assets/journey.mp4')],input=x.astype('float32').tobytes(),check=True)
