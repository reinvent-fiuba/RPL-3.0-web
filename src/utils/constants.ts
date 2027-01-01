export const testCodeC = `#include <criterion/criterion.h>  // No borrar esto!
#include "api.h"  // Modificar con el nombre de la api que se le entrega al alumno!

Test(misc, testName1) {
    cr_assert(fooNothing() == 0);
}

Test(misc, testName2) {
    cr_assert(fooNothing() == 0);
}`;

export const testCodePython = `import unittest  # No borrar esto!
import timeout_decorator
import assignment_main # El archivo del alumno

# Accede a las funciones del alumno desde el modulo assignment_main


class TestMethods(unittest.TestCase):

    @timeout_decorator.timeout(5)  # segundos
    def test_1(self):
        self.assertTrue(assignment_main.hola_mundo())

    def test_2(self):
        self.assertTrue(assignment_main.hola_mundo())`;

export const testCodeGo = `package main

import (
    "testing"
    "github.com/stretchr/testify/assert"
)

func TestSomething(t *testing.T) {
    assert.Equal(t, 1, 1)
}`;

export const testCodeRust = `use student_package::*; // El lib.rs del alumno. No borrar!

// IMPORTANTE:
// Los assert reportan fallas de la forma "assertion left == right failed".
// Nunca se muestran los nombres de las funciones/variables que tengan.
// Los mensajes de los assert solo se muestran si la aserción falla.
// Es altamente recomendable que se usen mensajes
// en los mismos para que el alumno pueda identificar la falla.
// Este es un archivo de ejemplo.

#[test]
fn foo_no_repetido_devuelve_resultado_esperado() {
    let obtained = foo_no_repetido();
    let expected = 1;
    assert_eq!(
        obtained, expected,
        "El resultado de foo_no_repetido() no es igual a 1"
    );
}

#[test]
fn bar_no_repetido_devuelve_resultado_esperado() {
    let obtained = bar_no_repetido();
    let expected = 2;
    let msg = format!("El resultado obtenido ({}) no es igual a {}", obtained, expected);
    assert_eq!(
        obtained, expected, "{}", msg
    );
    assert_ne!(
        obtained, 3,
        "El resultado de bar_no_repetido() no debe ser igual a 3"
    );
    assert!(
        obtained > 0,
        "El resultado de bar_no_repetido() debe ser mayor a 0"
    );
}`;

export const languageOptions = [
  { value: "c_std11", label: "C (std11)" },
  { value: "python_3.10", label: "Python 3.10" },
  { value: "go_1.19", label: "Go 1.19" },
  { value: "rust_1.88.0", label: "Rust" },
];

export const isKnownLanguage = (lang: string): boolean => languageOptions.some((o) => o.value === lang);

export const toVersionedLanguage = (lang: string): string =>
  languageOptions.find((o) => o.value.startsWith(lang + "_") || o.value === lang)?.value ?? lang;

export const getTestCodeForLanguage = (lang: string): string => {
  if (lang.startsWith("c_")) return testCodeC;
  if (lang.startsWith("python")) return testCodePython;
  if (lang.startsWith("go")) return testCodeGo;
  if (lang.startsWith("rust")) return testCodeRust;
  return testCodeC;
};

export const getMonacoLanguage = (lang: string): string => {
  if (lang.startsWith("c_")) return "c";
  if (lang.startsWith("python")) return "python";
  if (lang.startsWith("go")) return "go";
  if (lang.startsWith("rust")) return "rust";
  return "c";
};

export const getFileExtension = (lang: string): string => {
  if (lang.startsWith("c_")) return ".c";
  if (lang.startsWith("python")) return ".py";
  if (lang.startsWith("go")) return ".go";
  if (lang.startsWith("rust")) return ".rs";
  return ".c";
};

/** The file the runner starts from. Python's wrappers import it by this name. */
export const getMainFile = (lang: string): string =>
  lang.startsWith("python") ? "assignment_main.py" : `main${getFileExtension(lang)}`;
