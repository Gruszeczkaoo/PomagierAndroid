# Pomagier by Don 1.0.86 / skrypt 8.8.93

- Liga Meneli: usunięto widoczną tabelę Ostatnie mecze, bez kasowania archiwum.
- Lista rywali korzysta z aktualnego `match.opponentGangId`, `match.opponentName` i `opponents` zwracanych przez oficjalny GET overview. Historia służy wyłącznie do uzupełniania bilansu i XP aktualnych graczy według ID; nowi gracze mają status Brak historii.
- Automatyczny lekki odczyt overview co 5 minut po użyciu ligi, oraz odczyt na początku ręcznej synchronizacji. Ochrona przed pokazaniem przeterminowanej listy, zmianą meczu/konta i ucięciem dużego eksportu.
- Lista może być niedostępna, jeśli serwer nie zwraca rywali; nie zastępujemy jej listą historyczną. Potwierdzono nazwy pól overview w starszym eksporcie; niepusta lista nie była w nim dostępna, format wierszy sprawdzono na symulowanych danych. Wymaga sprawdzenia na koncie w grze.
