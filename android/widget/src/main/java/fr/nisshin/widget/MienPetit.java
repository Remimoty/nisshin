package fr.nisshin.widget;

/** Un widget composé, carré ou rond. */
public class MienPetit extends Mien {
    @Override
    String[] shapes() {
        return new String[]{"carre", "rond"};
    }
}
