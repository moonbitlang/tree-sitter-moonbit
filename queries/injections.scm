((comment) @injection.content
  (#set! injection.language "comment"))

(multiline_string_literal
  (multiline_language_directive
    language: (multiline_language) @injection.language)
  .
  (multiline_language_content) @injection.content)

; (function_definition
;  (external_linkage
;   target: (string_literal (string_fragment) @injection.language))
;  (external_source
;   (multiline_string_literal
;    (multiline_string_fragment
;     (multiline_string_content)
;     @injection.content
;     (#set! injection.combined)
;    )
;   )
;  )
; )
