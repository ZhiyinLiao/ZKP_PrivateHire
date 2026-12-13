pragma circom 2.2.0;
include "MerklePath.circom";
include "../node_modules/circomlib/circuits/comparators.circom";

template Eligibility(depth) {
    signal input s,rw,rc,m,a,z,E,J,v,Iw,Ic,Rw,Rc,t;
    signal input siblingsW[depth],bitsW[depth],siblingsC[depth],bitsC[depth];
    signal output D,N;

    signal zero <== IsZero()(s);
    zero === 0;
    _ <== Num2Bits(16)(m);
    _ <== Num2Bits(16)(t);
    signal below <== LessThan(16)([m,t]);
    below === 0;
    a*(a-1) === 0;
    z*(z-1) === 0;
    a*z === a+z-1;

    signal Bw <== Poseidon(3)([1,s,rw]);
    signal Bc <== Poseidon(3)([1,s,rc]);
    signal Lw <== Poseidon(5)([2,Iw,1,Bw,m]);
    signal Lc <== Poseidon(6)([3,Ic,1,Bc,a,z]);
    component work = MerklePath(depth);
    work.leaf <== Lw;
    work.siblings <== siblingsW;
    work.bits <== bitsW;
    work.root <== Rw;
    component cert = MerklePath(depth);
    cert.leaf <== Lc;
    cert.siblings <== siblingsC;
    cert.bits <== bitsC;
    cert.root <== Rc;
    D <== Poseidon(9)([6,E,J,v,Iw,Ic,Rw,Rc,t]);
    N <== Poseidon(4)([7,s,E,J]);
}

component main = Eligibility(8);
