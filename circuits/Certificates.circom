pragma circom 2.2.0;
include "MerklePath.circom";
include "../node_modules/circomlib/circuits/comparators.circom";

template Eligibility(depth) {
    signal input s,rw,rc,m,a,z,extra,E,J,v,Iw,Ic,Rw,Rc,t;
    signal input siblingsW[depth],bitsW[depth],siblingsC[depth],bitsC[depth];
    signal input reveal;
    signal output D,N,M;

    signal zero <== IsZero()(s);
    zero === 0;
    _ <== Num2Bits(16)(m);
    _ <== Num2Bits(16)(t);
    signal below <== LessThan(16)([m,t]);
    below === 0;
    a*(a-1) === 0;
    z*(z-1) === 0;
    // Three additional bits: Google Cloud, CKA, Security+.
    component more = Num2Bits(3);
    more.in <== extra;
    component claims = Num2Bits(5);
    claims.in <== reveal;
    claims.out[0]*(1-a) === 0;
    claims.out[1]*(1-z) === 0;
    for(var i=0;i<3;i++){
        claims.out[i+2]*(1-more.out[i]) === 0;
    }
    M <== reveal;

    signal Bw <== Poseidon(3)([1,s,rw]);
    signal Bc <== Poseidon(3)([1,s,rc]);
    signal Lw <== Poseidon(5)([2,Iw,1,Bw,m]);
    signal Lc <== Poseidon(7)([3,Ic,2,Bc,a,z,extra]);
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
