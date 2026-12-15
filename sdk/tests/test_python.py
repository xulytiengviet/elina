import pathlib, sys, unittest
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/"python"))
from elina_sdk import Trit
lib=sys.argv.pop()
class Test(unittest.TestCase):
    def test_reference(self):
        t=Trit(lib); p,s=t.quantize([-2,0,2,.1,-.1,1,-1])
        self.assertEqual(p,bytes([0x64,0x49]));self.assertEqual(t.unpack(p,7),[-1,0,1,0,0,1,-1]);self.assertEqual(t.dot_i8(p,[-128,3,4,5,6,7,8]),131)
        with self.assertRaises(ValueError):t.dot_i8(p,[128])
        with self.assertRaises(ValueError):t.unpack(bytes([3]),1)
unittest.main()
