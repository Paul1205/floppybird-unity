using UnityEngine;
using UnityEngine.UI;

// Ported from UnityScript (ui.js). Field names are unchanged so the references
// saved in level1.unity keep applying; the .meta GUID is also unchanged.
public class ScoreUI : MonoBehaviour
{
    public Bird bird;
    public Text scoreBoard;

    void Update()
    {
        scoreBoard.text = "Score : " + bird.score;
    }
}
