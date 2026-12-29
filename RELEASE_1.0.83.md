# Pomagier 1.0.83 / 8.8.90
- Prestiż: potwierdzone losowanie bez premium i spadek licznika o jeden nie wyłącza AUTO. Jeśli serwer potwierdza dostępne punkty, wykorzystuje aktualną listę. Przy zerze czeka na odnowienie, przy spadku większym niż jeden zatrzymuje się. Nie ponawia niepotwierdzonych POST.
- Zabezpieczenie ostatniego punktu: gdy ostatnie losowanie zmniejszyło licznik o jeden, nie losuje od nowa przy jednym pozostałym punkcie; wykorzysta świeżą listę, jeśli jest dostępna, lub poczeka na odnowienie. Nie przesądzamy, czy jednoptkowy spadek pochodzi z kosztu losowania czy opóźnionego stanu.
- Panel i eksport pokazują ostatni zaobserwowany stan punktów przed/po losowaniu. Pozostałe moduły bez zmian.
- Testy offline, bez zapytań do gry.
