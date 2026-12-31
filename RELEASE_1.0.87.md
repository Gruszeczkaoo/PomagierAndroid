# Pomagier by Don 1.0.87 / skrypt 8.8.94

- Operacja specjalna: dostawy bieżące pozostają priorytetem. Po uzupełnieniu wymagań włączonych produktów automat przygotowuje rzeczywisty zapas na jutro, nawet gdy gangowi nadal brakuje wyłączonych lub innych przedmiotów.
- Plan zapasu korzysta z aktualnej definicji operacji, plecaka, rupieciarni i kolejki. Status pokazuje etap, a pozostałe bieżące braki wyświetla osobno.
- Wihajster (540), Przyczłap (541), Fejkowy Katalizator (451) i Chip mocy (452) zawsze są chronione przed automatycznym wystawianiem, również podczas awaryjnego zwalniania plecaka. Nie zmieniamy ręcznych ofert ani nie anulujemy już wystawionych.
- Zachowano priorytet operacja > zysk > kolekcja, przełączniki ON/OFF, automatyczne dostawy posiadanych przedmiotów, brak zakupów i demontażu dla operacji.
- Testy regresji na kodzie 1.0.86: 45 brakujących wyłączonych chipów, produkcja dwóch włączonych produktów na jutro, powrót do bieżących wymagań, realny zapas i kolejka, wszystkie trzy ścieżki sprzedaży, brak automatycznej zmiany ceny chronionego produktu i brak regresji pozostałych modułów. Do potwierdzenia na żywym koncie po aktualizacji.
