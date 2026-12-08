///|
fn main {
  lexmatch "input" with longest {
  // <- keyword
  //       ^^^^^^^ string
  //               ^^^^ keyword
  //                    ^^^^^^^ keyword
    ("[^/]*/[^/]*" "/" (".*\n" as package_name)) if package_name != "skip" => "ok"
    // ^^^^^^^^^^^ string.regexp
    //             ^^^ string.regexp
    //                  ^^^ string.regexp
    //                     ^^ string.escape
    //                          ^^ keyword
    //                             ^^^^^^^^^^^^ variable
    //                                                              ^^^^^^ string
    //                                                                        ^^^^ string
    b"[0-9]+" as digits => "bytes"
    // ^^^^^^ string.regexp
    //        ^^ keyword
    //           ^^^^^^ variable
    //                     ^^^^^^^ string
    (re"^x" as prefix) + re"[0-9]+" => consume(prefix)
    // ^^^^ string.regexp
    //      ^^ keyword
    //         ^^^^^^ variable
    //                   ^^^^^^^^^^ string.regexp
    (reb"[0-9]+" as digits, before=head, after~) => consume(head, digits, after)
    // ^^^^^^^^^ string.regexp
    //           ^^ keyword
    //              ^^^^^^ variable
    //                      ^^^^^^ variable.member
    //                             ^^^^ variable
    //                                   ^^^^^ variable
    _ => ()
  }
  if x lexmatch? (host, ":" ("[0-9]+" as port_str)) {
    // ^^^^^^^^^ keyword
    //            ^^^^ variable
    //                  ^^^ string.regexp
    //                       ^^^^^^^^ string.regexp
    //                                ^^ keyword
    //                                   ^^^^^^^^ variable
    ()
  }
  if x =~ re"[a-z]+" {
    // ^^ operator
    //    ^^^^^^^^^^ string.regexp
    ()
  }
}
