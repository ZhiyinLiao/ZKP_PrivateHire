pragma circom 2.1.0;

template Smoke() {
    signal input x;
    signal output square;
    square <== x * x;
}

component main = Smoke();
