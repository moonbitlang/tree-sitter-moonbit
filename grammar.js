/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

const multiplicative_operators = ["*", "/", "%"];
const additive_operators = ["+", "-"];
const shift_operators = ["<<", ">>"];
const comparative_operators = [">", ">=", "<=", "<", "==", "!="];

// Characters of a name, as in `RE_LIDENT_START` and `RE_IDENT_CONTINUE` of
// moonbitlang/parser `lexer/regex.mbt`. Besides letters they cover CJK
// characters and emoji. Only ASCII A-Z starts an uppercase name.
const unicode_identifier_characters =
  "\\u{a1}-\\u{ac}\\u{ae}-\\u{2af}\\u{1100}-\\u{11ff}\\u{1e00}-\\u{1eff}" +
  "\\u{2070}-\\u{209f}\\u{2150}-\\u{218f}\\u{2e80}-\\u{2eff}\\u{2ff0}-\\u{2fff}" +
  "\\u{3001}-\\u{30ff}\\u{31c0}-\\u{9fff}\\u{ac00}-\\u{d7ff}\\u{f900}-\\u{faff}" +
  "\\u{fe00}-\\u{fe0f}\\u{fe30}-\\u{fe4f}\\u{1f000}-\\u{1fbff}" +
  "\\u{20000}-\\u{2a6df}\\u{2a700}-\\u{2ebef}\\u{2f800}-\\u{2fa1f}" +
  "\\u{30000}-\\u{323af}\\u{e0100}-\\u{e01ef}";
const identifier_continue = `[0-9A-Z_a-z${unicode_identifier_characters}]*`;
const identifier_name = `[A-Z_a-z${unicode_identifier_characters}]${identifier_continue}`;
const uppercase_name = `[A-Z]${identifier_continue}`;
const lowercase_name = `[_a-z${unicode_identifier_characters}]${identifier_continue}`;

const binaryExpression = (operand) => {
  /**
   * @type {[string, RuleOrLiteral][]}
   */
  const table = [
    ["multiplicative", choice(...multiplicative_operators)],
    ["additive", choice(...additive_operators)],
    ["shift", choice(...shift_operators)],
    ["comparative", choice(...comparative_operators)],
    ["bitwise_and", "&"],
    ["bitwise_xor", "^"],
    ["bitwise_or", "|"],
    ["and", "&&"],
    ["or", "||"],
  ];

  return choice(
    ...table.map(([precedence, operator]) =>
      prec.left(precedence, seq(operand, operator, operand))
    ),
    // Implication in proofs
    prec.right("implies", seq(operand, "→", operand))
  );
};

const attributableStatementExpressions = ($) => [
  $.let_expression,
  $.letrec_expression,
  $.and_expression,
  $.let_mut_expression,
  $.guard_expression,
  $.guard_let_expression,
  $.assign_expression,
  $.named_lambda_expression,
  $.named_matrix_expression,
  $.break_expression,
  $.continue_expression,
  $.return_expression,
  $.raise_expression,
  $.defer_expression,
  $.proof_assert_expression,
  $.proof_let_expression,
  $._expression,
  $.unfinished,
];

module.exports = grammar({
  name: "moonbit",

  extras: ($) => [$.comment, $.block_comment, /\s/, $._scanner_reset],

  externals: ($) => [
    $._scanner_reset,
    $._automatic_semicolon,
    ";",
    "#|",
    "$|",
    $._double_literal,
    "for",
    $._multiline_language_directive_start,
    $._multiline_language_continuation,
    $.error_sentinel,
  ],

  word: ($) => $.lowercase_identifier,

  supertypes: ($) => [
    $._expression,
    $._statement_expression,
    $._structure_item,
    $._type,
    $._pattern,
  ],

  precedences: ($) => [
    [
      $.apply_expression,
      $.access_expression,
      $.unary_expression,
      "append",
      "multiplicative",
      "additive",
      "shift",
      "comparative",
      "bitwise_and",
      "bitwise_xor",
      "bitwise_or",
      $.is_expression,
      $.regex_match_expression,
      "and",
      "or",
      "implies",
      "pipe",
    ],
    [$.range_pattern, $.is_expression],
    [$.dot_apply_expression, $.accessor, $.range_expression],
    [$.dot_dot_apply_expression, $.unary_expression],
    [$.array_access_expression, $.unary_expression],
    [$.unary_expression, $.range_expression],
    [$.unary_expression, $.as_expression],
    [$.or_pattern, $.as_pattern, $.default_pattern],
    [$.lexmatch_or_pattern, $.lexmatch_as_pattern],
  ],

  conflicts: ($) => [
    [$.optional_label, $.qualified_identifier],
    [$.positional_parameter, $.qualified_identifier],
    [$.unit_expression, $.parameters],
    [$.qualified_identifier, $.arrow_function_expression],
    [$.positional_parameter, $.identifier],
    [$.optional_label, $.identifier],
    [$._simple_expression, $.positional_parameter],
    [$._simple_type, $.positional_parameter],
    [$._simple_expression, $.arrow_function_expression],
    [$._simple_expression, $._non_pipe_simple_expression],
    [$._simple_pattern, $.lexmatch_simple_pattern],
    [$._expression, $.list_comprehension_for],
    [$.list_comprehension_for_binder, $._expression],
    [$.block_expression, $.map_expression],
    [$.block_expression, $.nonempty_block_expression],
    [$.extenum_definition, $._extenum_extension_target],
    [$.atomic_expression, $.map_element_key],
    [$.labeled_pattern_pun, $.qualified_identifier],
    [$.list_comprehension_binder, $.for_in_expression],
    [$.block_expression, $.empty_struct_or_map_pattern],
    [$.literal, $.map_element_key],
    [$.literal, $.regex_atom_pattern],
    [$.constructor_pattern, $.regex_atom_pattern],
  ],

  rules: {
    structure: ($) =>
      list($._semicolon, choice($._structure_item, $.package_statement)),

    _structure_item: ($) =>
      choice(
        $.package_declaration,
        $.import_declaration,
        $.using_declaration,
        $.type_definition,
        $.error_type_definition,
        $.struct_definition,
        $.tuple_struct_definition,
        $.enum_definition,
        $.extenum_definition,
        $.extenum_extension,
        $.enumview_definition,
        $.value_definition,
        $.const_definition,
        $.function_definition,
        $.test_definition,
        $.trait_definition,
        $.impl_definition,
        $.impl_declaration,
        $.trait_method_extension,
        $.type_alias_definition,
        $.trait_alias_definition,
        $.function_alias_definition
      ),

    package_statement: ($) =>
      choice($.package_assignment_statement, $.package_apply_statement),

    // Package declaration for .mbti interface files
    package_declaration: ($) => seq(token(prec(1, "package")), $.string_literal),

    // Import declaration for .mbti interface files
    import_declaration: ($) =>
      seq(
        optional($.attributes),
        token(prec(1, "import")),
        choice(
          seq(
            "{",
            list(",", $.import_item),
            "}",
            optional($.package_import_for_clause)
          ),
          seq("(", repeat($.import_item), ")"),
          seq($.package_import_kind, "{", list(",", $.import_item), "}")
        )
      ),

    import_item: ($) =>
      seq(
        field("path", $.string_literal),
        optional(
          choice(
            field("alias", $.package_identifier),
            seq("as", field("alias", $.package_identifier))
          )
        )
      ),

    package_import_for_clause: ($) =>
      seq("for", field("kind", $.package_import_kind)),

    package_import_kind: ($) => $.string_literal,

    package_assignment_statement: ($) =>
      seq(
        field("name", $.package_statement_identifier),
        "=",
        field("value", $.package_expression)
      ),

    package_apply_statement: ($) =>
      seq(
        field("name", $.package_statement_identifier),
        "(",
        list(",", $.package_argument),
        ")"
      ),

    package_argument: ($) =>
      seq(
        field(
          "label",
          choice($.package_statement_identifier, $.string_literal)
        ),
        ":",
        field("value", $.package_expression)
      ),

    package_expression: ($) =>
      choice(
        $.boolean_literal,
        $.integer_literal,
        $.string_literal,
        $.package_array_expression,
        $.package_map_expression
      ),

    package_array_expression: ($) => seq("[", list(",", $.package_expression), "]"),

    package_map_expression: ($) =>
      seq("{", list(",", $.package_map_entry), "}"),

    package_map_entry: ($) =>
      seq(
        field("key", $.string_literal),
        ":",
        field("value", $.package_expression)
      ),

    visibility: ($) => choice("priv", seq("pub", optional($.pub_attribute))),

    pub_attribute: (_) => seq("(", choice("readonly", "all", "open"), ")"),

    derive_item: ($) => seq($.type_name, optional($.arguments)),

    derive_directive: ($) => seq("derive", "(", list(",", $.derive_item), ")"),

    type_definition: ($) =>
      seq(
        optional($.attributes),
        optional("declare"),
        optional($.visibility),
        optional("extern"),
        "type",
        $.identifier,
        optional($.type_parameters),
        optional(seq("=", $._type)),
        optional($.derive_directive)
      ),

    error_type_definition: ($) =>
      seq(
        optional($.attributes),
        optional($.visibility),
        optional("extern"),
        choice(seq("type", "!"), "suberror"),
        $.identifier,
        optional(
          choice($._type, seq("{", list($._semicolon, $.enum_constructor), "}"))
        ),
        optional($.derive_directive)
      ),

    type_alias_target: ($) =>
      choice($.identifier, seq($.identifier, "as", $.identifier)),

    type_alias_targets: ($) =>
      choice(
        seq($._type, "as", $.identifier, optional($.type_parameters)),
        seq($._type, "=", $._type),
        seq($.package_identifier, $.dot_identifier),
        seq($.dot_identifier),
        seq($.package_identifier, ".(", list(",", $.type_alias_target), ")")
      ),

    type_alias_definition: ($) =>
      seq(
        optional($.attributes),
        optional($.visibility),
        "typealias",
        $.type_alias_targets
      ),

    struct_definition: ($) =>
      seq(
        optional($.attributes),
        optional($.visibility),
        "struct",
        $.identifier,
        optional($.type_parameters),
        "{",
        list($._semicolon, $._struct_body_item),
        "}",
        optional($.derive_directive)
      ),

    _struct_body_item: ($) =>
      choice(prec(1, $.struct_constructor_declaration), $.struct_field_declaration),

    tuple_struct_definition: ($) =>
      seq(
        optional($.attributes),
        optional($.visibility),
        "struct",
        $.identifier,
        optional($.type_parameters),
        "(",
        list(",", $._type),
        ")",
        optional($.derive_directive)
      ),

    struct_field_declaration: ($) =>
      seq(
        optional($.attributes),
        optional($.visibility),
        optional($.mutability),
        $._lowercase_identifier,
        ":",
        $._type
      ),

    struct_constructor_declaration: ($) =>
      seq(
        optional($.attributes),
        optional("async"),
        "fn",
        optional($.type_parameters),
        $._lowercase_identifier,
        alias($._signature_parameters, $.parameters),
        optional(choice(seq("->", $.return_type), $.error_annotation))
      ),

    enum_definition: ($) =>
      seq(
        optional($.attributes),
        optional($.visibility),
        "enum",
        $.identifier,
        optional($.type_parameters),
        "{",
        list($._semicolon, $.enum_constructor),
        "}",
        optional($.derive_directive)
      ),

    extenum_definition: ($) =>
      seq(
        optional($.attributes),
        optional("declare"),
        optional($.visibility),
        "extenum",
        $.identifier,
        optional($.type_parameters),
        optional($._extenum_body),
        optional($.derive_directive)
      ),

    extenum_extension: ($) =>
      seq(
        optional($.attributes),
        optional("declare"),
        optional($.visibility),
        "extenum",
        $._extenum_extension_target,
        optional($.type_parameters),
        "+=",
        $._extenum_body,
        optional($.derive_directive)
      ),

    _extenum_extension_target: ($) =>
      choice($.identifier, seq($.package_identifier, $.dot_uppercase_identifier)),

    _extenum_body: ($) => seq("{", list($._semicolon, $.enum_constructor), "}"),

    // A view presents a type through constructors computed by a function.
    enumview_definition: ($) =>
      seq(
        optional($.attributes),
        optional($.visibility),
        "enumview",
        optional($.type_parameters),
        $.identifier,
        "{",
        list($._semicolon, $.enum_constructor),
        "}",
        "for",
        field("type", $._type),
        "with",
        field("name", $._lowercase_identifier),
        $.parameters,
        $.block_expression
      ),

    enum_constructor_payload: ($) =>
      choice(
        seq(
          "(",
          list1(",", $.constructor_parameter),
          ")",
          optional(seq("=", $.integer_literal))
        ),
        seq("=", $.integer_literal)
      ),

    enum_constructor: ($) =>
      seq(
        optional($.attributes),
        $._uppercase_identifier,
        optional($.enum_constructor_payload)
      ),

    constructor_parameter: ($) =>
      choice(
        seq(optional("mut"), $._type),
        seq(optional("mut"), $.label, ":", $._type)
      ),

    value_definition: ($) =>
      seq(
        optional($.attributes),
        optional("declare"),
        optional($.visibility),
        "let",
        $._lowercase_identifier,
        choice(
          seq(optional($.type_annotation), "=", $._expression),
          $.type_annotation
        )
      ),

    const_definition: ($) =>
      seq(
        optional($.attributes),
        optional($.pub),
        "const",
        $._uppercase_identifier,
        optional($.type_annotation),
        "=",
        $._expression
      ),

    external_linkage: ($) => seq("extern", $.string_literal),

    external_source: ($) =>
      choice(
        $.string_literal,
        seq($.string_literal, $.string_literal),
        $.multiline_string_literal
      ),

    function_definition: ($) => {
      const signature = seq(
        optional($.attributes),
        // Keep declared functions in the same node so existing symbol queries
        // treat their names exactly like implemented functions.
        optional("declare"),
        optional($.visibility),
        optional($.external_linkage),
        optional("async"),
        "fn",
        optional($.type_parameters),
        $.function_identifier,
        optional("!"),
        optional(alias($._signature_parameters, $.parameters))
      );

      return choice(
        // With body (normal .mbt files)
        seq(
          signature,
          optional(choice(seq("->", $.return_type), $.error_annotation)),
          optional($.where_clause),
          $.block_expression
        ),
        seq(
          signature,
          optional(choice(seq("->", $.return_type), $.error_annotation)),
          "=",
          $.external_source
        ),
        // Without body (.mbti files) - requires return type to disambiguate from ASI
        seq(signature, choice(seq("->", $.return_type), $.error_annotation))
      );
    },

    _signature_parameters: ($) =>
      seq("(", list(",", $._signature_parameter), ")"),

    _signature_parameter: ($) =>
      choice($.parameter, alias($._signature_type_only_parameter, $.parameter)),

    _signature_type_only_parameter: ($) => $._type,

    test_definition: ($) =>
      seq(
        optional($.attributes),
        optional("async"),
        "test",
        optional($.string_literal),
        optional($.parameters),
        $.block_expression
      ),

    trait_definition: ($) =>
      seq(
        optional($.attributes),
        optional($.visibility),
        "trait",
        $.identifier,
        optional($.super_trait_declaration),
        optional(
          seq("{", list($._semicolon, $.trait_method_declaration), "}")
        )
      ),

    super_trait_declaration: ($) =>
      seq(":", plusList($.qualified_type_identifier)),

    trait_method_parameter: ($) => choice($._type, $.parameter),

    trait_method_declaration: ($) =>
      seq(
        optional($.attributes),
        optional("async"),
        optional(seq("fn", optional($.type_parameters))),
        $.function_identifier,
        optional("!"),
        optional($.type_parameters),
        "(",
        list(",", $.trait_method_parameter),
        ")",
        optional(choice(seq("->", $.return_type), $.error_annotation)),
        optional($.trait_method_default_annotation)
      ),

    trait_method_default_annotation: (_) => seq("=", "_"),

    trait_alias_target: ($) =>
      choice($.identifier, seq($.identifier, "as", $.identifier)),

    trait_alias_targets: ($) =>
      choice(
        seq($._type, "as", $.identifier, optional($.type_parameters)),
        seq($._type, "=", $._type),
        seq($.package_identifier, $.dot_identifier),
        seq($.dot_identifier),
        seq($.package_identifier, ".(", list(",", $.trait_alias_target), ")")
      ),

    trait_alias_definition: ($) =>
      seq(
        optional($.attributes),
        optional($.visibility),
        "traitalias",
        $.trait_alias_targets
      ),

    function_alias_target: ($) =>
      choice(
        $._lowercase_identifier,
        seq($._lowercase_identifier, "as", $._lowercase_identifier)
      ),

    function_alias_targets: ($) =>
      choice(
        seq($._lowercase_identifier, "=", $.qualified_identifier),
        $.function_alias_target,
        seq($.package_identifier, $.dot_lowercase_identifier),
        seq(
          $.package_identifier,
          $.dot_lowercase_identifier,
          "as",
          $._lowercase_identifier
        ),
        seq($.type_name, "::", $._lowercase_identifier),
        seq(
          $.type_name,
          "::",
          $._lowercase_identifier,
          "as",
          $._lowercase_identifier
        ),
        seq("(", list1(",", $.function_alias_target), ")"),
        seq(
          $.package_identifier,
          ".(",
          list(",", $.function_alias_target),
          ")"
        ),
        seq($.type_name, "::", "(", list(",", $.function_alias_target), ")")
      ),

    function_alias_definition: ($) =>
      seq(
        optional($.attributes),
        optional($.visibility),
        "fnalias",
        $.function_alias_targets
      ),

    using_target: ($) =>
      choice(
        seq("type", $._type, optional(seq("as", $.identifier))),
        seq("trait", $.qualified_type_identifier, optional(seq("as", $.identifier))),
        seq(
          $._lowercase_identifier,
          optional(seq("as", $._lowercase_identifier))
        ),
        seq(
          $._uppercase_identifier,
          optional(seq("as", $._uppercase_identifier))
        )
      ),

    using_targets: ($) =>
      choice(
        seq($.package_identifier, "{", list(",", $.using_target), "}"),
        seq($.type_name, "::", "{", list(",", $.using_target), "}")
      ),

    using_declaration: ($) =>
      seq(
        optional($.attributes),
        optional($.visibility),
        "using",
        $.using_targets
      ),

    impl_definition: ($) =>
      seq(
        optional($.attributes),
        optional($.visibility),
        "impl",
        optional($.type_parameters),
        $.type_name,
        optional(seq("for", $._type)),
        "with",
        optional(seq("fn", optional($.type_parameters))),
        $.function_identifier,
        optional("!"),
        $.parameters,
        optional(choice(seq("->", $.return_type), $.error_annotation)),
        choice($.block_expression, seq("=", $.external_source))
      ),

    // Impl declaration without body (for .mbti interface files)
    impl_declaration: ($) =>
      seq(
        optional($.attributes),
        optional("declare"),
        optional($.visibility),
        "impl",
        optional($.type_parameters),
        $.type_name,
        "for",
        $._type
      ),

    // `extend` promotes selected trait methods onto a type without defining
    // new bodies. Both local types and trait objects use the type-name syntax.
    trait_method_extension: ($) =>
      seq(
        optional($.attributes),
        optional($.visibility),
        "extend",
        field("type", $.type_name),
        "with",
        field("trait", $.type_name),
        "::",
        "{",
        list1(",", $.extended_method),
        "}"
      ),

    extended_method: ($) =>
      seq($._lowercase_identifier, optional(seq("as", $._lowercase_identifier))),

    _complex_expression: ($) =>
      choice(
        $.if_expression,
        $.while_expression,
        $.loop_expression,
        $.match_expression,
        $.lexmatch_expression,
        $.lexscan_expression,
        $.for_expression,
        $.for_in_expression,
        $.try_catch_expression,
        $.try_expression,
        $.labelled_block_expression,
        $.quantifier_expression,
        $.arrow_function_expression
      ),

    _arrow_function_body: ($) =>
      choice(
        $._expression,
        $.raise_expression,
        $.assign_expression,
        $.unfinished
      ),

    arrow_function_expression: ($) =>
      choice(
        seq($.parameters, "=>", $._arrow_function_body),
        seq($._lowercase_identifier, "=>", $._arrow_function_body),
        seq("_", "=>", $._arrow_function_body)
      ),

    pipe_arrow_function_expression: ($) =>
      prec(
        1,
        choice(
          seq($.parameters, "=>", $.block_expression),
          seq($._lowercase_identifier, "=>", $.block_expression),
          seq("_", "=>", $.block_expression)
        )
      ),

    _expression: ($) => choice($._complex_expression, $._simple_expression),

    _simple_expression: ($) =>
      choice(
        $.atomic_expression,
        $.qualified_identifier,
        $.unary_expression,
        $.struct_expression,
        alias($.nonempty_block_expression, $.block_expression),
        $.anonymous_lambda_expression,
        $.anonymous_matrix_lambda_expression,
        $.constructor_expression,
        $.apply_expression,
        $.array_access_expression,
        $.dot_apply_expression,
        $.dot_dot_apply_expression,
        $.access_expression,
        $.method_expression,
        $.unit_expression,
        $.tuple_expression,
        $.parenthesized_expression,
        $.constraint_expression,
        $.array_expression,
        $.map_expression,
        $.as_expression,
        $.is_expression,
        $.range_expression,
        $.append_expression,
        $.binary_expression,
        $.lexmatch_test_expression,
        $.regex_match_expression,
        "_"
      ),

    _non_pipe_expression: ($) =>
      choice(
        $._non_pipe_simple_expression,
        alias($._non_pipe_binary_expression, $.binary_expression)
      ),

    _non_pipe_simple_expression: ($) =>
      choice(
        $.atomic_expression,
        $.qualified_identifier,
        $.unary_expression,
        $.struct_expression,
        alias($.nonempty_block_expression, $.block_expression),
        $.anonymous_lambda_expression,
        $.anonymous_matrix_lambda_expression,
        $.constructor_expression,
        $.apply_expression,
        $.array_access_expression,
        $.dot_apply_expression,
        $.dot_dot_apply_expression,
        $.access_expression,
        $.method_expression,
        $.unit_expression,
        $.tuple_expression,
        $.parenthesized_expression,
        $.constraint_expression,
        $.array_expression,
        $.map_expression,
        $.as_expression,
        $.is_expression,
        $.range_expression,
        $.append_expression,
        $.lexmatch_test_expression,
        $.regex_match_expression,
        "_"
      ),

    atomic_expression: ($) => choice($.string_interpolation, $.literal),

    string_interpolation: ($) =>
      seq(
        choice('"', 'b"'),
        repeat($.string_fragment),
        $.interpolator,
        repeat(choice($.string_fragment, $.interpolator)),
        '"'
      ),

    interpolator: ($) => seq("\\{", $._expression, "}"),

    literal: ($) =>
      choice(
        $.boolean_literal,
        $.double_literal,
        $.float_literal,
        $.integer_literal,
        $.byte_literal,
        $.byte_escape_literal,
        $.char_literal,
        $.string_literal,
        $.bytes_literal,
        $.regex_literal,
        $.multiline_string_literal
      ),

    boolean_literal: (_) => choice("true", "false"),

    integer_literal: (_) =>
      token(
        choice(
          /[0-9][0-9_]*(UL|U|L|N)?/,
          /0[xX][0-9a-fA-F_]+(UL|U|L|N)?/,
          /0[oO][0-7_]+(UL|U|L|N)?/,
          /0[bB][01_]+(UL|U|L|N)?/
        )
      ),

    // integerPart = /[0-9][_0-9]*/,
    // decimalPart = /[_0-9]+/,
    // exponentPart = /[eE][0-9][_0-9]*/,
    // float_literal: _ => /[0-9][_0-9]*\.[_0-9]*([eE][0-9][_0-9]*)?/,

    float_literal: ($) => seq($._double_literal, token.immediate("F")),

    double_literal: ($) => $._double_literal,

    byte_literal: ($) =>
      seq("b'", choice($.escape_sequence, token.immediate(/[^'\r\n]/)), "'"),

    byte_escape_literal: (_) =>
      token(choice(/\\x[0-9a-fA-F]{1,2}/, /\\o[0-7]{1,3}/)),

    char_literal: ($) =>
      seq("'", choice($.escape_sequence, token.immediate(/[^'\r\n]/)), "'"),

    string_literal: ($) => choice(seq('"', repeat($.string_fragment), '"')),

    bytes_literal: ($) => seq('b"', repeat($.string_fragment), '"'),

    regex_literal: ($) => seq(choice('re"', 'reb"'), repeat($.string_fragment), '"'),

    string_fragment: ($) =>
      choice($.unescaped_string_fragment, $.escape_sequence),

    unescaped_string_fragment: (_) =>
      choice(
        token.immediate(prec(1, /\\[^ntbrf'"\\\/` {\r\n]/)),
        token.immediate(prec(1, /[^"\\\r\n]+/))
      ),

    escape_sequence: (_) =>
      choice(
        // \n, \t, \b, \r, \f, \', \", \\, \/, \`, and an escaped space
        token.immediate(/\\[ntbrf'"\\\/` ]/),
        // octal
        token.immediate(/\\o[0-7]{1,3}/),
        // hex
        token.immediate(/\\x[0-9a-fA-F]{1,2}/),
        token.immediate(/\\x\{[0-9a-fA-F]+\}/),
        // unicode
        token.immediate(/\\u[0-9a-fA-F]{4}/),
        token.immediate(/\\u\{[0-9a-fA-F]+\}/)
      ),

    multiline_language: (_) => token.immediate(/[A-Za-z0-9_][A-Za-z0-9_-]*/),

    multiline_language_directive: ($) =>
      seq(
        $._multiline_language_directive_start,
        field("language", $.multiline_language)
      ),

    multiline_string_prefix: ($) => "#|",

    _multiline_language_line_content: (_) => token.immediate(/[^\r\n]*/),

    multiline_language_content: ($) =>
      seq(
        $.multiline_string_prefix,
        $._multiline_language_line_content,
        repeat(
          seq(
            $._multiline_language_continuation,
            optional(
              alias(token.immediate(/[ \t]+/), $.multiline_string_indent)
            ),
            alias(token.immediate(/#\|/), $.multiline_string_prefix),
            $._multiline_language_line_content
          )
        )
      ),

    multiline_string_content: (_) => /[^\n]*/,

    multiline_string_fragment: ($) => seq("#|", $.multiline_string_content),

    multiline_interpolation_content: ($) =>
      choice(
        token.immediate(prec(1, /\\[^{]/)),
        token.immediate(prec(1, /[^\n\\]+/)),
        $.interpolator
      ),

    multiline_interpolation_fragment: ($) =>
      seq("$|", repeat($.multiline_interpolation_content)),

    multiline_string_literal: ($) =>
      choice(
        prec.left(
          seq(
            $.multiline_language_directive,
            $.multiline_language_content,
            repeat(
              choice(
                $.multiline_string_fragment,
                $.multiline_interpolation_fragment
              )
            )
          )
        ),
        prec.left(
          repeat1(
            choice(
              $.multiline_string_fragment,
              $.multiline_interpolation_fragment
            )
          )
        )
      ),

    unary_expression: ($) =>
      seq(choice("-", "+", "!"), $._simple_expression),

    _non_pipe_binary_expression: ($) =>
      binaryExpression($._non_pipe_expression),

    binary_expression: ($) =>
      choice(
        binaryExpression($._simple_expression),
        prec.left(
          "pipe",
          seq(
            $._simple_expression,
            "|>",
            choice($._simple_expression, $.pipe_arrow_function_expression)
          )
        ),
        prec.left(
          "pipe",
          seq(
            $._non_pipe_expression,
            "<|",
            choice($._non_pipe_expression, $.pipe_arrow_function_expression)
          )
        )
      ),

    struct_expression: ($) =>
      choice(
        seq(
          "{",
          choice(
            seq(
              $.labeled_expression_pun,
              ",",
              list(",", $.struct_field_expression)
            ),
            seq($.labeled_expression, optional(",")),
            seq(
              $.labeled_expression,
              ",",
              list1(",", $.struct_field_expression)
            )
          ),
          "}"
        ),
        seq($.type_name, "::", "{", list(",", $.struct_field_expression), "}"),
        seq(optional(seq($.type_name, "::")), "{", "..", $._expression, "}"),
        seq(
          optional(seq($.type_name, "::")),
          "{",
          "..",
          $._expression,
          ",",
          list(",", $.struct_field_expression),
          "}"
        )
      ),

    struct_field_expression: ($) =>
      choice($.labeled_expression, $.labeled_expression_pun),

    labeled_expression: ($) => seq($._lowercase_identifier, ":", $._expression),

    labeled_expression_pun: ($) => $._lowercase_identifier,

    block_expression: ($) =>
      seq("{", list($._semicolon, $._block_statement), "}"),

    nonempty_block_expression: ($) =>
      seq("{", list1($._semicolon, $._block_statement), "}"),

    // `letrec f = ... and g = ...` on one line has no semicolon before `and`.
    // Its nodes are siblings, as when `and` is on a line of its own.
    _block_statement: ($) =>
      choice(
        $._statement_expression,
        seq(
          choice($.letrec_expression, $.and_expression, $.attributed_statement),
          repeat1($.and_expression)
        )
      ),

    anonymous_lambda_expression: ($) =>
      seq(
        optional("async"),
        "fn",
        optional("!"),
        $.parameters,
        // Anonymous functions use the same explicit effect annotations as
        // named functions, including `raise`, `raise T`, and `noraise`.
        optional(choice(seq("->", $.return_type), $.error_annotation)),
        $.block_expression
      ),

    anonymous_matrix_lambda_expression: ($) =>
      seq(
        optional("async"),
        "fn",
        optional("!"),
        "{",
        list($._semicolon, $.matrix_case_clause),
        "}"
      ),

    pattern_guard: ($) => seq("if", $._expression),

    matrix_case_clause: ($) =>
      seq(
        list1(",", $._pattern),
        optional($.pattern_guard),
        "=>",
        $._statement_expression
      ),

    constructor_expression: ($) =>
      choice(
        $._uppercase_identifier,
        seq($.package_identifier, $.dot_uppercase_identifier),
        seq($.type_name, "::", $._uppercase_identifier),
        // A constructor from another package, as added by `extenum`
        seq(
          $.type_name,
          "::",
          $.package_identifier,
          $.dot_uppercase_identifier
        )
      ),

    labelled_argument: ($) => seq($._lowercase_identifier, "=", $._expression),

    forwarded_labelled_argument: ($) => $.label,

    optional_argument: ($) => seq($.optional_label, "=", $._expression),

    forwarded_optional_argument: ($) => seq($.optional_label),

    argument: ($) =>
      choice(
        $._expression,
        $.labelled_argument,
        $.forwarded_labelled_argument,
        $.optional_argument,
        $.forwarded_optional_argument
      ),

    apply_operator: ($) => choice("!", "!!", "?"),

    arguments: ($) => seq("(", list(",", $.argument), ")"),

    apply_expression: ($) =>
      prec.right(
        seq($._simple_expression, optional($.apply_operator), $.arguments)
      ),

    array_access_expression: ($) =>
      seq(
        $._simple_expression,
        "[",
        choice(
          $._expression,
          seq(optional($._expression), ":", optional($._expression))
        ),
        "]"
      ),

    dot_apply_expression: ($) =>
      seq(
        $._simple_expression,
        $.dot_identifier,
        "(",
        list(",", $.argument),
        ")"
      ),

    dot_dot_apply_expression: ($) =>
      seq(
        $._simple_expression,
        $.dot_dot_identifier,
        "(",
        list(",", $.argument),
        ")"
      ),

    access_expression: ($) => seq($._simple_expression, $.accessor),

    accessor: ($) => choice($.dot_identifier, seq(".", /[0-9]+/)),

    method_expression: ($) => seq($.type_name, "::", $._lowercase_identifier),

    unit_expression: (_) => seq("(", ")"),

    tuple_expression: ($) =>
      choice(
        seq(
          "(",
          $._expression,
          repeat1(seq(",", $._expression)),
          optional(","),
          ")"
        ),
        seq("(", $._expression, ",", ")")
      ),

    parenthesized_expression: ($) => seq("(", $._expression, ")"),

    constraint_expression: ($) => seq("(", $._expression, ":", $._type, ")"),

    array_expression: ($) =>
      choice(
        seq("[", list(",", seq(optional(".."), $._expression)), "]"),
        $.iterator_expression,
        $.list_comprehension_expression
      ),

    iterator_expression: ($) =>
      seq("[|", list(",", seq(optional(".."), $._expression)), "|]"),

    list_comprehension_expression: ($) => {
      const comprehension = seq(
        choice($.list_comprehension_for_in, $.list_comprehension_for),
        optional($.list_comprehension_guard),
        "=>",
        $._expression
      );
      // `[| ... |]` builds an iterator instead of an array.
      return choice(
        seq("[", comprehension, "]"),
        seq("[|", comprehension, "|]")
      );
    },

    list_comprehension_for_in: ($) =>
      seq(
        "for",
        strictList1(",", $.list_comprehension_binder),
        optional(","),
        "in",
        $._expression,
        optional(
          seq(
            $._semicolon,
            strictList(",", alias($.list_comprehension_for_binder, $.for_binder))
          )
        ),
        optional(
          seq(
            $._semicolon,
            strictList(",", alias($.list_comprehension_for_binder, $.for_binder))
          )
        )
      ),

    list_comprehension_for: ($) =>
      choice(
        seq(
          "for",
          strictList(",", alias($.list_comprehension_for_binder, $.for_binder)),
          $._semicolon,
          optional($._simple_expression),
          $._semicolon,
          strictList(",", alias($.list_comprehension_for_binder, $.for_binder))
        ),
        seq(
          "for",
          strictList(",", alias($.list_comprehension_for_binder, $.for_binder)),
          $._semicolon,
          $._simple_expression
        ),
        seq(
          "for",
          strictList1(",", alias($.list_comprehension_for_binder, $.for_binder))
        )
      ),

    list_comprehension_for_binder: ($) =>
      seq($._lowercase_identifier, "=", $._simple_expression),

    list_comprehension_binder: ($) => $._pattern,

    list_comprehension_guard: ($) => seq("if", $._expression),

    map_expression: ($) => seq("{", list(",", $.map_element_expression), "}"),

    map_element_key: ($) =>
      choice(
        $.literal,
        seq("-", choice($.integer_literal, $.double_literal, $.float_literal))
      ),

    map_element_expression: ($) => seq($.map_element_key, ":", $._expression),

    as_expression: ($) => seq($._simple_expression, "as", $.type_name),

    is_expression: ($) =>
      seq(
        $._simple_expression,
        "is",
        choice($.range_pattern, $._simple_pattern)
      ),

    match_expression: ($) =>
      seq(
        "match",
        $._simple_expression,
        "{",
        list($._semicolon, $.case_clause),
        "}"
      ),

    lexmatch_expression: ($) =>
      seq(
        "lexmatch",
        $._simple_expression,
        optional(
          choice(
            seq(choice("using", "with"), choice("first", "longest")),
            seq("with", $._lowercase_identifier)
          )
        ),
        "{",
        list($._semicolon, $.lexmatch_case_clause),
        "}"
      ),

    // Unlike lexmatch, lexscan accepts regex captures as well as a binder for
    // the complete token. Both forms share the existing regex pattern grammar.
    lexscan_expression: ($) =>
      seq(
        "lexscan",
        $._simple_expression,
        optional(seq("with", $._lowercase_identifier)),
        "{",
        list($._semicolon, $.lexscan_case_clause),
        "}"
      ),

    lexscan_case_clause: ($) =>
      choice(
        seq(
          $.lexscan_case_pattern,
          optional($.pattern_guard),
          "=>",
          $._statement_expression
        ),
        $.unfinished
      ),

    lexscan_case_pattern: ($) =>
      choice(
        $.regex_pattern,
        seq(
          "(",
          $.regex_pattern,
          ",",
          list1(",", $.regex_match_binding),
          ")"
        ),
        $._lowercase_identifier,
        $.any_pattern
      ),

    lexmatch_test_expression: ($) =>
      prec.right(
        -1,
        seq($._simple_expression, "lexmatch?", $.lexmatch_pattern)
      ),

    append_expression: ($) =>
      choice(
        prec.left("append", seq($.left_value, "<+", $._simple_expression)),
        prec.left(
          "append",
          seq($._simple_expression, "<?", $._simple_expression)
        )
      ),

    regex_match_expression: ($) =>
      seq($._simple_expression, "=~", $.regex_match_rhs),

    regex_match_rhs: ($) =>
      choice(
        $.regex_atom_pattern,
        seq("(", $.regex_as_pattern, ",", list(",", $.regex_match_binding), ")")
      ),

    regex_match_binding: ($) =>
      choice(seq($._lowercase_identifier, "=", $.identifier), $.label),

    regex_pattern: ($) => $.regex_as_pattern,

    regex_as_pattern: ($) =>
      prec.right(
        choice(
          $.regex_or_pattern,
          seq($.regex_atom_pattern, "as", $.identifier)
        )
      ),

    regex_or_pattern: ($) =>
      prec.left(
        seq($.regex_sequence_pattern, repeat(seq("|", $.regex_sequence_pattern)))
      ),

    regex_sequence_pattern: ($) =>
      prec.left(
        seq($.regex_atom_pattern, repeat(seq("+", $.regex_atom_pattern)))
      ),

    regex_atom_pattern: ($) =>
      choice(
        $.regex_literal,
        $.constructor_expression,
        seq("(", $.regex_as_pattern, ")")
      ),

    case_clause: ($) =>
      choice(
        seq(
          $._pattern,
          optional($.pattern_guard),
          "=>",
          $._statement_expression
        ),
        $.unfinished
      ),

    lexmatch_case_clause: ($) =>
      choice(
        seq(
          choice(
            $.lexmatch_pattern,
            $.regex_as_pattern,
            seq(
              "(",
              $.regex_as_pattern,
              ",",
              list(",", $.regex_match_binding),
              ")"
            )
          ),
          optional($.pattern_guard),
          "=>",
          $._statement_expression
        ),
        $.unfinished
      ),

    break_expression: ($) =>
      seq("break", optional($.label), strictList(",", $._expression)),

    continue_expression: ($) =>
      seq("continue", optional($.label), strictList(",", $._expression)),

    try_catch_expression: ($) =>
      seq(
        optional("try"),
        $._simple_expression,
        $.try_catch_clause,
        optional($.try_else_clause)
      ),

    // `try!` is one token: `try !x catch { ... }` negates `x` instead.
    try_expression: ($) => seq(choice("try!", "try?"), $._simple_expression),

    try_catch_clause: ($) =>
      seq(
        seq("catch", optional("!")),
        "{",
        list($._semicolon, $.case_clause),
        "}",
        optional($.noraise_clause)
      ),

    noraise_clause: ($) =>
      seq("noraise", "{", list($._semicolon, $.case_clause), "}"),

    try_else_clause: ($) =>
      seq("else", "{", list($._semicolon, $.case_clause), "}"),

    if_expression: ($) =>
      seq(
        "if",
        $._simple_expression,
        $.block_expression,
        optional($.else_clause)
      ),

    else_clause: ($) =>
      seq("else", choice($.block_expression, $.if_expression)),

    nobreak_clause: ($) => seq("nobreak", $.block_expression),

    attributed_statement: ($) =>
      seq($.attributes, choice(...attributableStatementExpressions($))),

    _statement_expression: ($) =>
      choice(
        $.struct_definition,
        $.enum_definition,
        $.type_definition,
        $.attributed_statement,
        ...attributableStatementExpressions($)
      ),

    defer_expression: ($) => seq(choice("defer", "errdefer"), $._expression),

    proof_assert_expression: ($) =>
      seq(token(prec(1, "proof_assert")), $._expression),

    proof_let_expression: ($) =>
      seq(
        token(prec(1, "proof_let")),
        $._lowercase_identifier,
        "=",
        $._expression
      ),

    unfinished: (_) => "...",

    let_expression: ($) =>
      seq("let", $._pattern, optional($.type_annotation), "=", $._expression),

    letrec_expression: ($) =>
      seq(
        "letrec",
        $._pattern,
        optional($.type_annotation),
        "=",
        $._expression
      ),

    and_expression: ($) =>
      seq("and", $._pattern, optional($.type_annotation), "=", $._expression),

    let_mut_expression: ($) =>
      seq(
        choice(seq("let", "mut"), "var"),
        $._lowercase_identifier,
        optional($.type_annotation),
        "=",
        $._expression
      ),

    guard_expression: ($) =>
      seq(
        choice("guard", "guard!"),
        $._simple_expression,
        optional($.guard_else_expression)
      ),

    guard_else_expression: ($) => seq("else", $.block_expression),

    guard_let_expression: ($) =>
      seq(
        choice("guard", "guard!"),
        "let",
        $._pattern,
        "=",
        $._simple_expression,
        optional($.guard_let_else_expression)
      ),

    guard_let_else_expression: ($) =>
      seq("else", "{", list($._semicolon, $.case_clause), "}"),

    assign_operator: ($) => choice("=", "+=", "-=", "*=", "/=", "%="),

    assign_expression: ($) =>
      seq($.left_value, $.assign_operator, $._expression),

    left_value: ($) =>
      choice(
        $.qualified_identifier,
        $.access_expression,
        $.array_access_expression
      ),

    named_lambda_expression: ($) =>
      seq(
        optional("async"),
        "fn",
        $._lowercase_identifier,
        optional("!"),
        $.parameters,
        optional(choice(seq("->", $.return_type), $.error_annotation)),
        $.block_expression
      ),

    named_matrix_expression: ($) =>
      seq(
        optional("async"),
        "fn",
        $._lowercase_identifier,
        optional("!"),
        "{",
        list($._semicolon, $.matrix_case_clause),
        "}"
      ),

    loop_label: ($) => seq($.label, ":"),

    // `break label~ value` leaves the block. With `label~~`, an unlabelled
    // `break` or `continue` inside still refers to the enclosing loop.
    labelled_block_expression: ($) => seq($.loop_label, $.block_expression),

    quantifier_expression: ($) =>
      seq(
        field("quantifier", choice("∀", "∃")),
        field("name", $._lowercase_identifier),
        ":",
        field("type", $._type),
        ",",
        field("body", choice($.quantifier_expression, $._simple_expression))
      ),

    where_clause_field: ($) => seq($._lowercase_identifier, ":", $._expression),

    where_clause: ($) =>
      seq("where", "{", list(",", $.where_clause_field), "}"),

    while_expression: ($) =>
      seq(
        optional($.loop_label),
        "while",
        $._simple_expression,
        $.block_expression,
        optional(choice($.else_clause, $.nobreak_clause))
      ),

    loop_expression: ($) =>
      seq(
        optional($.loop_label),
        "loop",
        strictList1(",", $._expression),
        "{",
        list($._semicolon, $.matrix_case_clause),
        "}"
      ),

    for_binder: ($) => seq($._lowercase_identifier, "=", $._expression),

    for_expression: ($) =>
      choice(
        seq(
          optional($.loop_label),
          "for",
          strictList(",", $.for_binder),
          $._semicolon,
          optional($._expression),
          $._semicolon,
          strictList(",", $.for_binder),
          $.block_expression,
          optional(choice($.else_clause, $.nobreak_clause)),
          optional($.where_clause)
        ),
        seq(
          optional($.loop_label),
          "for",
          strictList(",", $.for_binder),
          $._semicolon,
          optional($._expression),
          $.block_expression,
          optional(choice($.else_clause, $.nobreak_clause)),
          optional($.where_clause)
        ),
        seq(
          optional($.loop_label),
          "for",
          strictList(",", $.for_binder),
          $.block_expression,
          optional(choice($.else_clause, $.nobreak_clause)),
          optional($.where_clause)
        )
      ),

    for_in_expression: ($) =>
      seq(
        optional($.loop_label),
        "for",
        strictList(",", $._pattern),
        optional(","),
        "in",
        $._expression,
        optional(
          seq(
            $._semicolon,
            strictList(",", $.for_binder),
            optional(seq($._semicolon, strictList(",", $.for_binder)))
          )
        ),
        $.block_expression,
        optional(choice($.else_clause, $.nobreak_clause)),
        optional($.where_clause)
      ),

    range_expression: ($) =>
      prec.left(
        seq(
          $._simple_expression,
          choice(
            "..<",
            "..=",
            "..<=",
            "..>",
            "..>=",
            token(prec(1, ">..")),
            token(prec(1, ">=.."))
          ),
          $._simple_expression
        )
      ),

    return_expression: ($) => seq("return", optional($._expression)),

    raise_expression: ($) => seq("raise", $._expression),

    // Patterns

    _pattern: ($) =>
      choice(
        $._simple_pattern,
        $.range_pattern,
        $.as_pattern,
        $.or_pattern,
        $.default_pattern
      ),

    as_pattern: ($) => seq($._pattern, "as", $._lowercase_identifier),

    or_pattern: ($) => prec.right(seq($._pattern, "|", $._pattern)),

    // `with` supplies bindings missing from one side of an or-pattern. It has
    // lower precedence than `|`, so a grouped fallback can cover several arms.
    default_pattern: ($) =>
      prec.right(
        seq($._pattern, "with", list1(",", $.default_pattern_binding))
      ),

    default_pattern_binding: ($) =>
      prec.right(
        seq($._lowercase_identifier, "=", $._non_pipe_expression)
      ),

    _simple_pattern: ($) =>
      choice(
        "..",
        $.parenthesized_pattern,
        $.atomic_pattern,
        $._lowercase_identifier,
        $.constructor_pattern,
        $.bitstring_pattern,
        $.tuple_pattern,
        $.constraint_pattern,
        $.array_pattern,
        $.struct_pattern,
        $.map_pattern,
        $.empty_struct_or_map_pattern,
        $.any_pattern
      ),

    parenthesized_pattern: ($) => seq("(", $._pattern, ")"),

    atomic_pattern: ($) =>
      choice(
        $.literal,
        seq("-", $.integer_literal),
        seq("-", $.double_literal),
        seq("-", $.float_literal)
      ),

    any_pattern: (_) => "_",

    constructor_pattern_argument: ($) =>
      choice(
        seq($._lowercase_identifier, "=", $._pattern),
        $.label,
        $._pattern
      ),

    constructor_pattern: ($) =>
      prec.right(
        seq(
          choice(
            $.constructor_expression,
            seq($.type_name, "::", choice("..", "_"))
          ),
          optional(seq("(", list(",", $.constructor_pattern_argument), ")"))
        )
      ),

    tuple_pattern: ($) =>
      seq("(", $._pattern, ",", list1(",", $._pattern), ")"),

    constraint_pattern: ($) => seq("(", $._pattern, ":", $._type, ")"),

    array_pattern: ($) => seq("[", list(",", $.array_sub_pattern), "]"),

    // `u16le(x)`, `bytes(16, view)`, ... The compiler takes any lowercase name
    // here and checks it later.
    bitstring_pattern: ($) =>
      prec(
        1,
        seq(
          alias($.lowercase_identifier, $.bitstring_constructor),
          "(",
          list1(
            ",",
            choice(
              seq($._lowercase_identifier, "=", $._pattern),
              $.label,
              $._pattern
            )
          ),
          ")"
        )
      ),

    lexmatch_pattern: ($) =>
      choice(
        $.lexmatch_or_pattern,
        $.lexmatch_as_pattern,
        $.lexmatch_range_pattern,
        $.lexmatch_sequence_pattern,
        $.lexmatch_simple_pattern
      ),

    lexmatch_sequence_pattern: ($) =>
      prec.right(
        1,
        seq($.lexmatch_simple_pattern, repeat1($.lexmatch_simple_pattern))
      ),

    lexmatch_or_pattern: ($) =>
      prec.right(0, seq($.lexmatch_pattern, "|", $.lexmatch_pattern)),

    lexmatch_as_pattern: ($) =>
      prec.right(0, seq($.lexmatch_pattern, "as", $._lowercase_identifier)),

    lexmatch_range_pattern: ($) =>
      prec.left(
        2,
        seq(
          $.lexmatch_simple_pattern,
          choice("..<", "..="),
          $.lexmatch_simple_pattern
        )
      ),

    lexmatch_simple_pattern: ($) =>
      choice(
        $.lexmatch_parenthesized_pattern,
        $.atomic_pattern,
        $._lowercase_identifier,
        $.constructor_pattern,
        $.lexmatch_tuple_pattern,
        $.constraint_pattern,
        $.array_pattern,
        $.any_pattern
      ),

    lexmatch_tuple_pattern: ($) =>
      seq("(", $.lexmatch_pattern, ",", list1(",", $.lexmatch_pattern), ")"),

    lexmatch_parenthesized_pattern: ($) =>
      seq("(", $.lexmatch_pattern, ")"),

    array_sub_pattern: ($) =>
      choice(
        seq("..", $.qualified_identifier),
        seq("..", $.constructor_expression),
        seq("..", $.string_literal),
        seq("..", $.bytes_literal),
        $._pattern
      ),

    struct_pattern: ($) =>
      choice(
        seq(
          "{",
          list1(",", $.struct_field_pattern),
          optional(seq("..", optional(","))),
          "}"
        ),
        seq("{", "..", optional(","), "}")
      ),

    struct_field_pattern: ($) =>
      choice($.labeled_pattern, $.labeled_pattern_pun),

    labeled_pattern: ($) => seq($._lowercase_identifier, ":", $._pattern),

    labeled_pattern_pun: ($) => $._lowercase_identifier,

    map_pattern: ($) =>
      seq(
        "{",
        list1(",", $.map_element_pattern),
        optional(seq("..", optional(","))),
        "}"
      ),

    map_element_pattern: ($) =>
      seq($.map_element_key, optional("?"), ":", $._pattern),

    empty_struct_or_map_pattern: (_) => seq("{", "}"),

    range_pattern: ($) =>
      seq(
        $._simple_pattern,
        choice(
          "..<",
          "..=",
          "..<=",
          token(prec(1, ">..")),
          token(prec(1, ">=.."))
        ),
        $._simple_pattern
      ),

    _type: ($) => choice($._simple_type, $.function_type),

    tuple_type: ($) =>
      seq("(", $._type, repeat1(seq(",", $._type)), optional(","), ")"),

    function_type: ($) =>
      seq(
        optional("async"),
        "(",
        list(",", $._type),
        ")",
        seq("->", $.return_type)
      ),

    _simple_type: ($) =>
      choice(
        $.qualified_type_identifier,
        $.apply_type,
        $.tuple_type,
        $.trait_object_type,
        $.parenthesized_type,
        $.option_type,
        "_"
      ),

    parenthesized_type: ($) => seq("(", $._type, ")"),

    apply_type: ($) => seq($.qualified_type_identifier, $.type_arguments),

    option_type: ($) => prec.left(1, seq($._simple_type, "?")),

    trait_object_type: ($) => seq("&", $.qualified_type_identifier),

    type_arguments: ($) => seq("[", list1(",", $._type), "]"),

    type_parameters: ($) => seq("[", list1(",", $.type_identifier), "]"),

    type_annotation: ($) => seq(":", $._type),

    error_annotation: ($) => {
      const error = choice(
        "raise",
        "noraise",
        seq("raise", $._type),
        seq("raise", "?")
      );
      return prec.right(
        choice(
          error,
          "nocancel",
          seq(error, "+", "nocancel"),
          seq("nocancel", "+", error)
        )
      );
    },

    return_type: ($) =>
      choice(
        $._type,
        seq($._simple_type, "!"),
        seq($._simple_type, "!", $._type),
        seq($._simple_type, "?", $._type),
        seq($._simple_type, $.error_annotation)
      ),

    // `label~~` names a labelled block that is transparent to `break`.
    label: ($) => seq($._lowercase_identifier, choice("~", "~~")),

    optional_label: ($) => seq($._lowercase_identifier, "?"),

    positional_parameter: ($) =>
      seq(choice($._lowercase_identifier, "_"), optional($.type_annotation)),

    labelled_parameter: ($) => seq($.label, optional($.type_annotation)),

    optional_parameter: ($) =>
      seq($.optional_label, optional($.type_annotation)),

    optional_parameter_with_default: ($) =>
      seq(
        choice($.label, $.optional_label),
        optional($.type_annotation),
        "=",
        $._expression
      ),

    parameter: ($) =>
      choice(
        $.positional_parameter,
        $.labelled_parameter,
        $.optional_parameter,
        $.optional_parameter_with_default
      ),

    parameters: ($) => seq("(", list(",", $.parameter), ")"),

    any: (_) => "_",
    mutability: (_) => "mut",
    pub: (_) => "pub",

    // Identifiers
    uppercase_identifier: (_) => new RegExp(uppercase_name, "u"),

    _uppercase_identifier: ($) => $.uppercase_identifier,

    lowercase_identifier: (_) => new RegExp(lowercase_name, "u"),

    _lowercase_identifier: ($) => $.lowercase_identifier,

    identifier: ($) => choice($._uppercase_identifier, $._lowercase_identifier),

    package_statement_identifier: (_) => /[_a-z][_a-zA-Z0-9-]*/,

    _semicolon: ($) => choice($._automatic_semicolon, ";"),

    dot_identifier: ($) =>
      choice($.dot_lowercase_identifier, $.dot_uppercase_identifier),

    dot_lowercase_identifier: (_) => new RegExp(`\\.${lowercase_name}`, "u"),

    dot_uppercase_identifier: (_) => new RegExp(`\\.${uppercase_name}`, "u"),

    dot_dot_identifier: ($) =>
      seq("..", new RegExp(identifier_name, "u")),

    package_identifier: (_) =>
      /@[A-Za-z_][A-Za-z0-9_-]*(\/[A-Za-z_][A-Za-z0-9_-]*)*/,

    qualified_identifier: ($) =>
      choice(
        $._lowercase_identifier,
        seq($.package_identifier, $.dot_lowercase_identifier)
      ),

    qualified_type_identifier: ($) =>
      choice($.identifier, seq($.package_identifier, $.dot_identifier)),

    type_name: ($) =>
      choice(
        $.qualified_type_identifier,
        seq("&", $.qualified_type_identifier)
      ),

    function_identifier: ($) =>
      choice(
        $._lowercase_identifier,
        seq($.type_name, "::", $._lowercase_identifier),
        seq($.type_name, "::", $._uppercase_identifier)
      ),

    type_identifier: ($) =>
      choice($.identifier, seq($.identifier, ":", $.constraints)),

    constraints: ($) => list1("+", $.constraint),

    constraint: ($) => $.qualified_type_identifier,

    comment: (_) => /\/\/.*/,

    block_comment: (_) => token(seq("/*", /[^*]*\*+([^/*][^*]*\*+)*/, "/")),

    attribute_properties: ($) =>
      seq(token.immediate("("), list(",", $.attribute_property), ")"),

    attribute_property: ($) =>
      choice(
        seq($._lowercase_identifier, "=", $.attribute_expression),
        $.attribute_expression
      ),

    attribute_expression: ($) =>
      choice(
        seq($.package_identifier, $.dot_identifier),
        seq($.package_identifier, $.dot_identifier, $.attribute_properties),
        $._lowercase_identifier,
        $._uppercase_identifier,
        seq($._lowercase_identifier, $.dot_lowercase_identifier),
        seq($._lowercase_identifier, $.attribute_properties),
        seq(
          $._lowercase_identifier,
          $.dot_lowercase_identifier,
          $.attribute_properties
        ),
        seq($._uppercase_identifier, $.attribute_properties),
        $.attribute_array,
        $.string_literal
      ),

    attribute_array: ($) => seq("[", list(",", $.attribute_expression), "]"),

    attribute: ($) => seq("#", $.attribute_expression),

    attributes: ($) => repeat1($.attribute),
  },
});

/**
 * @param {RuleOrLiteral} separator
 * @param {Rule} rule
 * @returns {Rule}
 */
function list(separator, rule) {
  return optional(list1(separator, rule));
}

/**
 *
 * @param {RuleOrLiteral} separator
 * @param {Rule} rule
 * @returns {SeqRule}
 */
function list1(separator, rule) {
  return seq(rule, repeat(seq(separator, rule)), optional(separator));
}

/**
 * @param {RuleOrLiteral} separator
 * @param {Rule} rule
 * @returns {Rule}
 */
function strictList(separator, rule) {
  return optional(strictList1(separator, rule));
}

/**
 * @param {RuleOrLiteral} separator
 * @param {Rule} rule
 * @returns {SeqRule}
 */
function strictList1(separator, rule) {
  return seq(rule, repeat(seq(separator, choice(rule, "$..."))));
}

/**
 *
 * @param {Rule} rule
 *
 * @returns {ChoiceRule}
 */
function plusList(rule) {
  return optional(plusList1(rule));
}

/**
 *
 * @param {Rule} rule
 *
 * @returns {SeqRule}
 */
function plusList1(rule) {
  return seq(
    rule,
    repeat(seq("+", rule))
    // no trailing separator
  );
}
