///|
fn main {
  let one_line =
    // language=moonbit
    #|fn add(x : Int) -> Int { x + 1 }
    // <- punctuation.special
    //^^ keyword.function
    //   ^^^ function
    //       ^ variable.parameter
    //           ^^^ type.builtin
    //                             ^ number

  let multi_line =
    // language=moonbit
    #|fn sub(x : Int) -> Int {
    #|
    #|  x - 2 }
    // <- punctuation.special
    //  ^ variable
    //    ^ operator
    //      ^ number
    //        ^ punctuation.bracket

  let mixed =
    // language=moonbit
    #|let n = 1
    $|interp \{n}
    // <- string
    //^^^^^^ string
    //       ^^ punctuation.special
    //         ^ variable
    #|plain
    // <- string
    //^^^^^ string

  let fallback =
    // language=unknown
    #|fn plain() {}
    // <- punctuation.special
    //^^ string
    //   ^^^^^ string

  let ignored = // language=moonbit
    #|fn plain() {}
    // <- string
    //^^ string
    //   ^^^^^ string
}
