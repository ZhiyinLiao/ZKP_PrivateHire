pragma circom 2.2.0;
include "../node_modules/circomlib/circuits/poseidon.circom";

// Test-only outputs. Never use this circuit for applications.
template HashVectors() {
    signal input s, rw, rc, m, a, z;
    signal input E, J, v, Iw, Ic, Rw, Rc, t;
    signal output D, N, Bw, Bc, Lw, Lc, empty, node, reverse;

    Bw <== Poseidon(3)([1, s, rw]);
    Bc <== Poseidon(3)([1, s, rc]);
    Lw <== Poseidon(5)([2, Iw, 1, Bw, m]);
    Lc <== Poseidon(6)([3, Ic, 1, Bc, a, z]);
    empty <== Poseidon(2)([4, 0]);
    node <== Poseidon(3)([5, Lw, Lc]);
    reverse <== Poseidon(3)([5, Lc, Lw]);
    D <== Poseidon(9)([6, E, J, v, Iw, Ic, Rw, Rc, t]);
    N <== Poseidon(4)([7, s, E, J]);
}

component main = HashVectors();
