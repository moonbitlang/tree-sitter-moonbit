enumview View {
// <- keyword.type
//       ^^^^ type.definition
  #deprecated
  // <- attribute
  Case(Int)
  // <- constructor
} for @treesitter-lint.Language with view(self) {
//    ^^^^^^^^^^^^^^^^ module
//                                   ^^^^ function
  Case(1)
}

declare impl Show for View
// <- keyword.modifier

fn main {
  let value = answer~: {
  //          ^^^^^^^^ label
    break answer~ try! f(1)
    //    ^^^^^^^ label
    //            ^^^^ keyword.exception
  }
  var count = 0
  // <- keyword
  let not = not(value)
  //        ^^^ function.call
  match value {
    [u16le(a), ..] => ()
    // <- punctuation.bracket
    // ^^^ constructor
    1>=..0 => ()
    // <- number
    //^^^^ operator
  }
  proof_assert ∀ i : Int, p(i) → q(i)
  // <- keyword
}
