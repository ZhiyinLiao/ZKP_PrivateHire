pragma circom 2.2.0;
include "../node_modules/circomlib/circuits/poseidon.circom";

template MerklePath(depth) {
    signal input leaf, siblings[depth], bits[depth], root;
    signal x[depth+1], delta[depth];
    x[0] <== leaf;
    for (var i=0; i<depth; i++) {
        bits[i]*(bits[i]-1) === 0;
        delta[i] <== bits[i]*(siblings[i]-x[i]);
        x[i+1] <== Poseidon(3)([5,x[i]+delta[i],siblings[i]-delta[i]]);
    }
    x[depth] === root;
}
